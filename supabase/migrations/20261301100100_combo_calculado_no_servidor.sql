-- =============================================================================
-- Combo do dia calculado pelo banco
-- -----------------------------------------------------------------------------
-- economy_credit lia user_combos.max_multiplier_reached, que ninguem no servidor
-- calculava: o combo era sempre 1x para quem usa o app e 2x para quem gravasse a
-- coluna pela API (authenticated tinha UPDATE sem restricao). Agora:
--
-- 1) economy_credit cria/incrementa a linha do dia e calcula o multiplicador
--    pelo contador (3 acoes = 1.5x, 5 = 2x). APLICAR ISTO PASSA A PAGAR O COMBO
--    que a tela ja anuncia.
-- 2) authenticated perde UPDATE e DELETE em user_combos. O INSERT continua,
--    porque o front atual cria a linha do dia, mas entra sempre zerado.
-- 3) add_xp deixa de somar o p_bonus do cliente; o bonus de sequencia do ponto
--    passa direto por economy_credit.
--
-- Corpos a partir do catalogo vivo. Idempotente; nao altera dado existente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) economy_credit
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer DEFAULT 0)
 RETURNS TABLE(id uuid, xp integer, level integer, coins integer, amount integer, already boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_xp INTEGER;
  v_level INTEGER;
  v_coins INTEGER;
  v_amount INTEGER;
  v_base INTEGER;
  v_owner UUID;
  v_multiplicador NUMERIC := 1.0;
  v_multiplicador_power NUMERIC := 1.0;
  v_bonus_combo INTEGER := 0;
  v_bonus_cliente INTEGER := GREATEST(COALESCE(p_bonus, 0), 0);
  v_acoes INTEGER;
  -- Mesmo dia que o front le (diaLocal) e que o ponto usa.
  v_hoje DATE := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  IF p_credit NOT IN ('xp', 'coins') THEN
    RAISE EXCEPTION 'credito invalido: %', p_credit;
  END IF;

  -- Trava de idempotencia: a linha so existe uma vez por evento/credito.
  -- Reserva de idempotencia. Quem reabre/finaliza um evento marca a reserva
  -- como revogada em vez de apagar a linha: o historico do que ja foi pago
  -- continua auditavel. Reserva viva continua bloqueando o credito repetido;
  -- reserva revogada volta a valer (o evento novo pagou de novo).
  -- `amount` NAO e zerado nem na criacao nem na reativacao: o valor pago
  -- ontem e a prova do que ja saiu do caixa, e o estorno (revogacao) leva
  -- esse valor. Quem escreve o amount e o UPDATE com `v_amount` no fim.
  INSERT INTO public.economy_grants (user_id, kind, source_id, credit, amount, revoked_at)
  VALUES (p_user_id, p_kind, p_source_id, p_credit, 0, NULL)
  ON CONFLICT (user_id, kind, source_id, credit)
  DO UPDATE SET revoked_at = NULL, revoke_reason = NULL
    WHERE public.economy_grants.revoked_at IS NOT NULL;

  IF NOT FOUND THEN
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  SELECT s.owner_id,
         CASE WHEN p_credit = 'xp' THEN s.xp_amount ELSE s.coin_amount END
    INTO v_owner, v_base
    FROM public.economy_reward_source(p_kind, p_source_id) s;

  IF v_owner IS NULL OR v_owner <> p_user_id THEN
    -- Sem fato previo para este usuario: nao credita. A reserva NAO e
    -- apagada: fica revogada, com a trilha da tentativa, e volta a valer
    -- quando o fato existir.
    UPDATE public.economy_grants g
       SET revoked_at = now(), revoke_reason = 'sem_fato_previo'
     WHERE g.user_id = p_user_id AND g.kind = p_kind
       AND g.source_id = p_source_id AND g.credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  IF COALESCE(v_base, 0) <= 0 THEN
    UPDATE public.economy_grants g SET revoked_at = now(), revoke_reason = 'sem_fato_previo'
     WHERE g.user_id = p_user_id AND g.kind = p_kind
       AND g.source_id = p_source_id AND g.credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  v_amount := v_base;

  IF p_credit = 'xp' THEN
    -- Combo do destinatario: o banco conta a acao (criando a linha do dia) e
    -- calcula o multiplicador pelo contador. Faixas do front (COMBO_TIERS):
    -- 3 acoes = 1.5x, 5 ou mais = 2x (teto).
    INSERT INTO public.user_combos AS uc (user_id, combo_date, actions_count, last_action_at)
    VALUES (p_user_id, v_hoje, 1, now())
    ON CONFLICT (user_id, combo_date) DO UPDATE
       SET actions_count = uc.actions_count + 1,
           last_action_at = now()
    RETURNING uc.actions_count INTO v_acoes;

    v_multiplicador := CASE WHEN v_acoes >= 5 THEN 2.0
                            WHEN v_acoes >= 3 THEN 1.5
                            ELSE 1.0 END;

    UPDATE public.user_combos uc
       SET current_multiplier = v_multiplicador,
           max_multiplier_reached = v_multiplicador
     WHERE uc.user_id = p_user_id
       AND uc.combo_date = v_hoje;

    -- Power-up vigente do destinatario, tambem decidido aqui. Combo e
    -- power-up NAO empilham: dividem o mesmo teto de 2x (regra da main).
    SELECT LEAST(GREATEST(up.multiplier, 1.0), 2.0) INTO v_multiplicador_power
      FROM public.user_power_ups up
     WHERE up.user_id = p_user_id
       AND up.expires_at > now()
     ORDER BY up.expires_at DESC
     LIMIT 1;

    v_multiplicador := GREATEST(COALESCE(v_multiplicador, 1.0),
                                COALESCE(v_multiplicador_power, 1.0));
    v_bonus_combo := ROUND(v_base * (v_multiplicador - 1));

    -- Bonus de combo limitado a 2x o valor autorizado; o bonus vindo do
    -- cliente (p_bonus) mantem o mesmo teto.
    v_amount := v_base
              + LEAST(v_bonus_combo, v_base)
              + LEAST(v_bonus_cliente, v_base);

    IF LEAST(v_bonus_combo, v_base) + LEAST(v_bonus_cliente, v_base) > 0 THEN
      UPDATE public.user_combos uc
         SET total_bonus_xp = uc.total_bonus_xp
                              + LEAST(v_bonus_combo, v_base)
                              + LEAST(v_bonus_cliente, v_base)
       WHERE uc.user_id = p_user_id
         AND uc.combo_date = v_hoje;
    END IF;

    UPDATE public.profiles AS pr
       SET xp = pr.xp + v_amount,
           level = GREATEST(pr.level, floor((pr.xp + v_amount) / 1000) + 1)
     WHERE pr.id = p_user_id
     RETURNING pr.id, pr.xp, pr.level, pr.coins INTO id, v_xp, v_level, v_coins;
  ELSE
    UPDATE public.profiles AS pr
       SET coins = pr.coins + v_amount
     WHERE pr.id = p_user_id
     RETURNING pr.id, pr.xp, pr.level, pr.coins INTO id, v_xp, v_level, v_coins;
  END IF;

  IF id IS NULL THEN
    RAISE EXCEPTION 'perfil nao encontrado';
  END IF;

  UPDATE public.economy_grants g SET amount = v_amount
   WHERE g.user_id = p_user_id AND g.kind = p_kind
     AND g.source_id = p_source_id AND g.credit = p_credit;

  RETURN QUERY SELECT id, v_xp, v_level, v_coins, v_amount, FALSE;
END;
$function$;

-- -----------------------------------------------------------------------------
-- 2) user_combos: o cliente nao decide contador nem multiplicador
-- -----------------------------------------------------------------------------
-- SECURITY INVOKER de proposito: current_user e quem esta gravando. Dentro de
-- economy_credit (SECURITY DEFINER) ele e o dono da funcao, nao o cliente.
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
-- 3) add_xp e ponto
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
