-- =============================================================================
-- 20261267000000 — Crédito do ponto e do resgate de missão na mesma transação
-- -----------------------------------------------------------------------------
-- Causa (diagnóstico desta rodada): dois fluxos chamam a RPC que grava o fato e
-- depois creditam o prêmio numa SEGUNDA chamada do cliente:
--
--   1. `attendanceService.checkIn`: `attendance_check_in()` grava a batida e o
--      streak; o XP sai depois, em `profilesService.addXp` (`attendanceService.ts:288`).
--   2. `missionsService.claimReward`: `claim_mission_reward()` marca `claimed`;
--      o XP/moedas saem depois, em `addXp`/`addCoins` (`missionsService.ts:181-185`).
--
-- Em ambos, se a segunda chamada falhar (rede, aba fechada, app morto), o fato
-- fica gravado e o prêmio NÃO sai — e como `economy_credit` é idempotente por
-- (`user_id`, `kind`, `source_id`), tentar de novo devolve `already = true` e
-- credita zero. O colaborador perde a recompensa de forma definitiva.
--
-- Correção: as duas RPCs passam a creditar dentro da própria transação, com o
-- valor do catálogo do banco (`economy_reward_source`), e devolvem o que foi
-- creditado (`xp_credited`, `coins_credited`). O front para de creditar por
-- fora no caminho novo; o caminho antigo (migration não aplicada) fica intacto.
--
-- O bônus de marco de streak, que o front somava em `baseXp` mas o servidor
-- ignorava (`add_xp` usa o valor de `attendance_settings.xp_punctual_checkin`),
-- passa a ser creditado por `add_xp(..., p_bonus)` com `xp_streak_bonus`.
--
-- Idempotente: DROP + CREATE porque o RETURNS TABLE muda; REVOKE/GRANT refeitos;
-- ledger registrado. Nenhum dado existente é alterado.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) claim_mission_reward — marca o resgate e credita na mesma transação
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.claim_mission_reward(uuid);

CREATE FUNCTION public.claim_mission_reward(p_progress_id uuid)
RETURNS TABLE (
  progress_id uuid,
  mission_id uuid,
  xp_reward integer,
  coin_reward integer,
  xp_credited integer,
  coins_credited integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_mission uuid;
  v_xp_previsto integer := 0;
  v_coins_previsto integer := 0;
  v_xp integer := 0;
  v_coins integer := 0;
  v_coins_antes integer := 0;
  v_coins_depois integer := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'nao autenticado' USING ERRCODE = '28000';
  END IF;

  UPDATE public.user_mission_progress AS ump
     SET claimed = true
   WHERE ump.id = p_progress_id
     AND ump.user_id = v_user_id
     AND ump.completed_at IS NOT NULL
     AND COALESCE(ump.claimed, false) = false
  RETURNING ump.mission_id INTO v_mission;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'missao nao concluida ou recompensa ja resgatada' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(m.xp_reward, 0), COALESCE(m.coin_reward, 0)
    INTO v_xp_previsto, v_coins_previsto
    FROM public.department_missions m
   WHERE m.id = v_mission;

  IF v_xp_previsto > 0 THEN
    SELECT c.amount INTO v_xp
      FROM public.add_xp(v_user_id, 'mission', p_progress_id::text, 0) c;
  END IF;

  IF v_coins_previsto > 0 THEN
    -- `add_coins` devolve o total de moedas do perfil, não o valor creditado
    -- agora; o que interessa aqui é o delta desta transação.
    SELECT pr.coins INTO v_coins_antes FROM public.profiles pr WHERE pr.id = v_user_id;
    PERFORM public.add_coins(v_user_id, 'mission', p_progress_id::text);
    SELECT pr.coins INTO v_coins_depois FROM public.profiles pr WHERE pr.id = v_user_id;
    v_coins := COALESCE(v_coins_depois, 0) - COALESCE(v_coins_antes, 0);
  END IF;

  RETURN QUERY SELECT p_progress_id, v_mission, v_xp_previsto, v_coins_previsto,
                      COALESCE(v_xp, 0), COALESCE(v_coins, 0);
END;
$$;

COMMENT ON FUNCTION public.claim_mission_reward(uuid) IS
  'Resgata a recompensa da missão numa única operação: marca claimed (dono, concluída, ainda não resgatada) e credita XP/moedas do catálogo na mesma transação, devolvendo xp_credited/coins_credited.';

REVOKE ALL ON FUNCTION public.claim_mission_reward(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_mission_reward(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2) attendance_check_in — grava a batida, o streak e credita o XP
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.attendance_check_in();

CREATE FUNCTION public.attendance_check_in()
RETURNS TABLE (
  record_id uuid,
  check_in timestamptz,
  is_punctual boolean,
  late_minutes integer,
  current_streak integer,
  streak_updated boolean,
  streak_milestone_reached boolean,
  xp_credited integer,
  xp_base integer,
  bonus_xp integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $ponto$
DECLARE
  v_uid uuid := auth.uid();
  v_agora timestamptz := now();
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_hora time := (now() AT TIME ZONE 'America/Sao_Paulo')::time;
  v_inicio time;
  v_tolerancia integer;
  v_marco integer;
  v_bonus_marco integer := 0;
  v_limite time;
  v_pontual boolean;
  v_atraso integer;
  v_id uuid;
  v_streak public.attendance_streaks;
  v_novo integer;
  v_atingiu_marco boolean := false;
  v_xp integer := 0;
  v_base integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sessao obrigatoria' USING ERRCODE = '28000';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.attendance_records r
     WHERE r.user_id = v_uid
       AND (r.check_in AT TIME ZONE 'America/Sao_Paulo')::date = v_hoje
  ) THEN
    RAISE EXCEPTION 'Você já registrou o ponto de hoje.' USING ERRCODE = '23505';
  END IF;

  SELECT s.work_start_time, s.tolerance_minutes, s.streak_milestone, s.xp_streak_bonus
    INTO v_inicio, v_tolerancia, v_marco, v_bonus_marco
    FROM public.attendance_settings s
   WHERE s.department_id = (
           SELECT t.department_id
             FROM public.team_members t
            WHERE t.user_id = v_uid
            ORDER BY t.joined_at DESC
            LIMIT 1
         )
      OR s.department_id IS NULL
   ORDER BY s.department_id NULLS LAST
   LIMIT 1;

  IF v_inicio IS NULL THEN
    v_inicio := '08:00'::time;
    v_tolerancia := 10;
    v_marco := 5;
    v_bonus_marco := 0;
  END IF;

  v_limite := v_inicio + make_interval(mins => v_tolerancia);
  v_pontual := v_hora <= v_limite;
  v_atraso := CASE
    WHEN v_pontual THEN 0
    ELSE GREATEST(0, floor(extract(epoch FROM (v_hora - v_limite)) / 60)::integer)
  END;

  INSERT INTO public.attendance_records (user_id, check_in, is_punctual, late_minutes)
  VALUES (v_uid, v_agora, v_pontual, v_atraso)
  RETURNING id INTO v_id;

  INSERT INTO public.attendance_streaks (user_id)
  VALUES (v_uid)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_streak FROM public.attendance_streaks WHERE user_id = v_uid FOR UPDATE;
  v_novo := v_streak.current_streak;

  IF v_pontual AND v_streak.last_punctual_date IS DISTINCT FROM v_hoje THEN
    IF v_streak.last_punctual_date = v_hoje - 1 THEN
      v_novo := v_streak.current_streak + 1;
    ELSE
      v_novo := 1;
    END IF;

    v_atingiu_marco := v_novo > 0
      AND v_marco > 0
      AND v_novo % v_marco = 0
      AND v_novo > v_streak.current_streak;

    UPDATE public.attendance_streaks
       SET current_streak = v_novo,
           best_streak = GREATEST(best_streak, v_novo),
           last_punctual_date = v_hoje,
           total_punctual_days = total_punctual_days + 1,
           updated_at = v_agora
     WHERE user_id = v_uid;
  END IF;

  -- Crédito na mesma transação: se o combo ou o catálogo falharem, a batida
  -- também desfaz, e o colaborador pode bater o ponto de novo.
  IF v_pontual THEN
    SELECT COALESCE(r.xp_amount, 0) INTO v_base
      FROM public.economy_reward_source('checkin', v_id::text) r;

    SELECT c.amount INTO v_xp
      FROM public.add_xp(
        v_uid,
        'checkin',
        v_id::text,
        CASE WHEN v_atingiu_marco THEN GREATEST(COALESCE(v_bonus_marco, 0), 0) ELSE 0 END
      ) c;
  END IF;

  RETURN QUERY SELECT v_id, v_agora, v_pontual, v_atraso, v_novo,
                      v_pontual AND v_streak.last_punctual_date IS DISTINCT FROM v_hoje,
                      v_atingiu_marco,
                      COALESCE(v_xp, 0),
                      COALESCE(v_base, 0),
                      CASE WHEN v_atingiu_marco THEN GREATEST(COALESCE(v_bonus_marco, 0), 0) ELSE 0 END;
END;
$ponto$;

COMMENT ON FUNCTION public.attendance_check_in() IS
  'Bate o ponto com horário do servidor no fuso de São Paulo, calcula pontualidade/atraso, atualiza o streak e credita o XP (base + bônus de marco de streak) na mesma transação. Uma batida por dia por usuário.';

REVOKE ALL ON FUNCTION public.attendance_check_in() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attendance_check_in() TO authenticated;

-- -----------------------------------------------------------------------------
-- 3) Ledger
-- -----------------------------------------------------------------------------
INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
VALUES ('20261267000000', 'credito_junto_do_fato_missao_e_ponto', ARRAY[]::text[])
ON CONFLICT (version) DO NOTHING;