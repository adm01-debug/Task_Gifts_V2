-- =============================================================================
-- Combo do dia: o cliente deixa de decidir contador, multiplicador e bonus
-- -----------------------------------------------------------------------------
-- economy_credit le user_combos.max_multiplier_reached, que ninguem no servidor
-- calcula: quem usa o app recebe 1x, e quem gravasse a coluna pela API
-- (authenticated tinha UPDATE sem restricao) recebia 2x. Agora:
--
-- 1) authenticated perde UPDATE e DELETE em user_combos. O INSERT continua,
--    porque o front atual cria a linha do dia, mas entra sempre zerado.
-- 2) add_xp deixa de somar o p_bonus do cliente; o bonus de sequencia do ponto
--    passa direto por economy_credit.
--
-- economy_credit NAO muda: o XP de quem usa o app continua o mesmo de hoje.
-- Pagar o combo pelo banco (ate 2x) e decisao de negocio do dono; o SQL pronto
-- esta em docs/pendencias/17-combo-pago-pelo-banco.sql (fora de migrations de
-- proposito, para nao ser aplicado junto).
--
-- Corpos a partir do catalogo vivo. Idempotente; nao altera dado existente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) user_combos: o cliente nao decide contador nem multiplicador
-- -----------------------------------------------------------------------------
-- SECURITY INVOKER de proposito: current_user e quem esta gravando. Dentro de
-- uma funcao SECURITY DEFINER ele e o dono da funcao, nao o cliente.
CREATE OR REPLACE FUNCTION public.user_combo_do_cliente_zerado()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.actions_count := 0;
    NEW.current_multiplier := 1.0;
    NEW.max_multiplier_reached := 1.0;
    NEW.total_bonus_xp := 0;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_user_combo_do_cliente_zerado ON public.user_combos;
CREATE TRIGGER trg_user_combo_do_cliente_zerado
  BEFORE INSERT ON public.user_combos
  FOR EACH ROW EXECUTE FUNCTION public.user_combo_do_cliente_zerado();

REVOKE UPDATE, DELETE ON public.user_combos FROM anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2) add_xp e ponto
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer DEFAULT 0)
 RETURNS TABLE(id uuid, xp integer, level integer, amount integer, already boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  IF auth.uid() IS DISTINCT FROM p_user_id
     AND p_kind NOT IN ('kudos', 'weekly', 'challenge') THEN
    RAISE EXCEPTION 'add_xp so credita na propria economia'
      USING HINT = 'use o evento de kudos para o remetente creditar terceiro';
  END IF;

  RETURN QUERY
    SELECT c.id, c.xp, c.level, c.amount, c.already
      -- p_bonus fica na assinatura por compatibilidade, mas vem do cliente:
      -- nao entra no credito.
      FROM public.economy_credit(p_user_id, p_kind, p_source_id, 'xp', 0) c;
end;
$function$;

CREATE OR REPLACE FUNCTION public.attendance_check_in()
 RETURNS TABLE(record_id uuid, check_in timestamp with time zone, is_punctual boolean, late_minutes integer, current_streak integer, streak_updated boolean, streak_milestone_reached boolean, xp_credited integer, xp_base integer, bonus_xp integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
      FROM public.economy_credit(
        v_uid,
        'checkin',
        v_id::text,
        'xp',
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
$function$;
