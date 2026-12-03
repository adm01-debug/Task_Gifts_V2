-- =============================================================================
-- Ponto decidido no servidor: horário, fuso e pontualidade não vêm do cliente
-- -----------------------------------------------------------------------------
-- Hoje attendanceService.checkIn (src/services/attendanceService.ts:143) lê
-- `new Date()` do dispositivo para calcular is_punctual e late_minutes e grava
-- o registro direto em attendance_records. Basta adiantar o relógio do celular
-- para ficar "pontual" e somar XP/streak. O dia também era calculado em UTC, o
-- que jogava para o dia seguinte qualquer batida depois das 21h em Brasília.
--
-- Esta migration:
--   1. cria attendance_check_in()/attendance_check_out(), que decidem tudo com
--      now() no fuso America/Sao_Paulo (não há coluna de fuso em
--      attendance_settings; a Promo opera em São Paulo — trocar aqui se mudar);
--   2. move para o servidor a atualização de attendance_streaks;
--   3. fecha a escrita direta em attendance_records e attendance_streaks, que
--      hoje é livre para o próprio usuário (policies "Users can insert own
--      attendance" e "Users can manage own streaks", 20261228140000:750 e :755).
--
-- O XP do check-in continua no front (combo e missão dependem dele e são
-- idempotentes por economy_grants); o que passa a ser atestado pelo servidor é
-- a PONTUALIDADE e o STREAK, que é o que a fraude mirava.
--
-- Idempotente: CREATE OR REPLACE e DROP IF EXISTS. Não altera dado existente.
-- Aplicar depois de 20261232020000 (índice de uma batida por dia).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) attendance_check_in — decide pontualidade, grava a batida e o streak
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.attendance_check_in()
RETURNS TABLE (
  record_id uuid,
  check_in timestamptz,
  is_punctual boolean,
  late_minutes integer,
  current_streak integer,
  streak_updated boolean,
  streak_milestone_reached boolean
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
  v_limite time;
  v_pontual boolean;
  v_atraso integer;
  v_id uuid;
  v_streak public.attendance_streaks;
  v_novo integer;
  v_atingiu_marco boolean := false;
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

  -- Mesma regra do front antes: departamento do usuário quando existir,
  -- senão a configuração global (department_id IS NULL). ORDER BY explícito em
  -- cada coluna: com LIMIT 1 o Postgres não promete qual linha sobrevive ao
  -- filtro OR, e sem dep JOIN (1) vs NULL global (NULLS LAST) a global vencia.
  SELECT s.work_start_time, s.tolerance_minutes, s.streak_milestone
    INTO v_inicio, v_tolerancia, v_marco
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

  RETURN QUERY SELECT v_id, v_agora, v_pontual, v_atraso, v_novo,
                      v_pontual AND v_streak.last_punctual_date IS DISTINCT FROM v_hoje,
                      v_atingiu_marco;
END;
$ponto$;

COMMENT ON FUNCTION public.attendance_check_in() IS
  'Bate o ponto com horário do servidor no fuso de São Paulo, calcula pontualidade/atraso e atualiza o streak. Uma batida por dia por usuário.';

REVOKE ALL ON FUNCTION public.attendance_check_in() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attendance_check_in() TO authenticated;

-- -----------------------------------------------------------------------------
-- 2) attendance_check_out — só fecha a batida do dia local
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.attendance_check_out()
RETURNS public.attendance_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $ponto$
DECLARE
  v_uid uuid := auth.uid();
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_registro public.attendance_records;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sessao obrigatoria' USING ERRCODE = '28000';
  END IF;

  UPDATE public.attendance_records r
     SET check_out = now()
   WHERE r.id = (
           SELECT i.id
             FROM public.attendance_records i
            WHERE i.user_id = v_uid
              AND (i.check_in AT TIME ZONE 'America/Sao_Paulo')::date = v_hoje
              AND i.check_out IS NULL
            ORDER BY i.check_in DESC
            LIMIT 1)
  RETURNING * INTO v_registro;

  RETURN v_registro;
END;
$ponto$;

COMMENT ON FUNCTION public.attendance_check_out() IS
  'Fecha a batida de ponto do dia local (America/Sao_Paulo) do usuário da sessão.';

REVOKE ALL ON FUNCTION public.attendance_check_out() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attendance_check_out() TO authenticated;

-- -----------------------------------------------------------------------------
-- 3) Fecha a escrita direta: só as RPCs acima gravam ponto e streak
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can insert own attendance" ON public.attendance_records;
DROP POLICY IF EXISTS "Users can update own attendance" ON public.attendance_records;
DROP POLICY IF EXISTS "Users can manage own streaks" ON public.attendance_streaks;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.attendance_records FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.attendance_streaks FROM authenticated, anon;

-- O front lê attendance_records para montar a tela; o SELECT fica em pé
-- (policies "Users can view own attendance" e "Managers can view team attendance").
GRANT SELECT ON TABLE public.attendance_records TO authenticated;
GRANT SELECT ON TABLE public.attendance_streaks TO authenticated;