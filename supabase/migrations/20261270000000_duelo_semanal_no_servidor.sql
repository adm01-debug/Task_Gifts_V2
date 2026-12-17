-- Duelo semanal 1x1: criacao, apuracao e premio passam a rodar no servidor.
--
-- Antes: em public.weekly_challenges o INSERT e o UPDATE tinham policy apenas
-- para admin, e o app era quem criava o desafio, gravava challenger_xp_gained /
-- opponent_xp_gained e marcava status/winner_id. Para um usuario comum essas
-- escritas eram recusadas pela RLS e o erro de completeChallenge nao era
-- aguardado no hook, entao o duelo nunca concluia, winner_id ficava nulo e
-- economy_reward_source('weekly') (que so paga wc.winner_id) nunca pagava nada.
-- Resultado medido: 7 desafios ativos acumulados, 1 concluido (por script/admin).
--
-- Agora: weekly_challenge_start() cria/retorna o duelo da semana com o XP
-- inicial lido de profiles, weekly_challenge_settle() apura pela variacao real de
-- XP, grava o vencedor e credita o premio via add_xp/add_coins (idempotentes por
-- economy_grants), e um job diario apura os duelos vencidos.

-- 1) Inicio do duelo da semana ----------------------------------------------
CREATE OR REPLACE FUNCTION public.weekly_challenge_start()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_user uuid := auth.uid();
  v_inicio date := (date_trunc('week', now() AT TIME ZONE 'America/Sao_Paulo'))::date;
  v_fim date := (date_trunc('week', now() AT TIME ZONE 'America/Sao_Paulo'))::date + 6;
  v_linha public.weekly_challenges;
  v_oponente uuid;
  v_xp integer;
  v_xp_oponente integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'sessao ausente' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_linha
    FROM public.weekly_challenges wc
   WHERE wc.week_start = v_inicio
     AND wc.status = 'active'
     AND (wc.challenger_id = v_user OR wc.opponent_id = v_user)
   ORDER BY wc.created_at
   LIMIT 1;

  -- Ja existe duelo nesta semana: devolve sem recriar e sem renotificar.
  IF v_linha.id IS NOT NULL THEN
    RETURN jsonb_build_object('created', false, 'challenge', to_jsonb(v_linha));
  END IF;

  SELECT COALESCE(p.xp, 0) INTO v_xp FROM public.profiles p WHERE p.id = v_user;
  IF v_xp IS NULL THEN
    RAISE EXCEPTION 'perfil inexistente' USING ERRCODE = '22023';
  END IF;

  -- Oponente: perfil sem duelo ativo nesta semana mais proximo no XP.
  SELECT p.id, COALESCE(p.xp, 0)
    INTO v_oponente, v_xp_oponente
    FROM public.profiles p
   WHERE p.id <> v_user
     AND NOT EXISTS (
           SELECT 1 FROM public.weekly_challenges w2
            WHERE w2.week_start = v_inicio
              AND w2.status = 'active'
              AND (w2.challenger_id = p.id OR w2.opponent_id = p.id)
         )
   ORDER BY abs(COALESCE(p.xp, 0) - v_xp), p.id
   LIMIT 1;

  IF v_oponente IS NULL THEN
    RAISE EXCEPTION 'sem oponente disponivel nesta semana' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.weekly_challenges (
    challenger_id, opponent_id, week_start, week_end,
    challenger_xp_start, opponent_xp_start,
    challenger_xp_gained, opponent_xp_gained
  ) VALUES (
    v_user, v_oponente, v_inicio, v_fim,
    v_xp, v_xp_oponente, 0, 0
  )
  RETURNING * INTO v_linha;

  RETURN jsonb_build_object('created', true, 'challenge', to_jsonb(v_linha));
END;
$fn$;

-- 2) Apuracao e premio -------------------------------------------------------
CREATE OR REPLACE FUNCTION public.weekly_challenge_settle(p_challenge_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_user uuid := auth.uid();
  v_c public.weekly_challenges;
  v_ganho_c integer;
  v_ganho_o integer;
  v_vencedor uuid;
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  IF p_challenge_id IS NULL THEN
    RAISE EXCEPTION 'desafio ausente' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_c FROM public.weekly_challenges WHERE id = p_challenge_id FOR UPDATE;
  IF v_c.id IS NULL THEN
    RAISE EXCEPTION 'desafio inexistente' USING ERRCODE = '22023';
  END IF;

  -- Sem sessao (job do cron / service_role) e contexto confiavel.
  IF v_user IS NOT NULL
     AND v_user <> v_c.challenger_id
     AND v_user <> v_c.opponent_id
     AND NOT public.has_role(v_user, 'admin') THEN
    RAISE EXCEPTION 'sem permissao' USING ERRCODE = '42501';
  END IF;

  IF v_c.status = 'completed' THEN
    RETURN jsonb_build_object(
      'success', true, 'already', true,
      'winner_id', v_c.winner_id,
      'challenger_xp_gained', v_c.challenger_xp_gained,
      'opponent_xp_gained', v_c.opponent_xp_gained
    );
  END IF;

  IF v_hoje <= v_c.week_end THEN
    RAISE EXCEPTION 'semana ainda em andamento' USING ERRCODE = '22023';
  END IF;

  v_ganho_c := GREATEST(0,
    COALESCE((SELECT p.xp FROM public.profiles p WHERE p.id = v_c.challenger_id),
             v_c.challenger_xp_start) - v_c.challenger_xp_start);
  v_ganho_o := GREATEST(0,
    COALESCE((SELECT p.xp FROM public.profiles p WHERE p.id = v_c.opponent_id),
             v_c.opponent_xp_start) - v_c.opponent_xp_start);

  IF v_ganho_c > v_ganho_o THEN
    v_vencedor := v_c.challenger_id;
  ELSIF v_ganho_o > v_ganho_c THEN
    v_vencedor := v_c.opponent_id;
  ELSE
    v_vencedor := NULL;  -- empate: ninguem recebe
  END IF;

  UPDATE public.weekly_challenges
     SET challenger_xp_gained = v_ganho_c,
         opponent_xp_gained = v_ganho_o,
         winner_id = v_vencedor,
         updated_at = now()
   WHERE id = p_challenge_id;

  IF v_vencedor IS NOT NULL THEN
    PERFORM public.add_xp(v_vencedor, 'weekly', p_challenge_id::text, 0);
    PERFORM public.add_coins(v_vencedor, 'weekly', p_challenge_id::text);
  END IF;

  UPDATE public.weekly_challenges
     SET status = 'completed', updated_at = now()
   WHERE id = p_challenge_id;

  RETURN jsonb_build_object(
    'success', true, 'already', false,
    'winner_id', v_vencedor,
    'challenger_xp_gained', v_ganho_c,
    'opponent_xp_gained', v_ganho_o
  );
END;
$fn$;

-- 3) Apuracao dos duelos vencidos (job diario) --------------------------------
CREATE OR REPLACE FUNCTION public.weekly_challenges_settle_vencidos()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_id uuid;
  v_apurados integer := 0;
BEGIN
  FOR v_id IN
    SELECT wc.id
      FROM public.weekly_challenges wc
     WHERE wc.status = 'active'
       AND wc.week_end < (now() AT TIME ZONE 'America/Sao_Paulo')::date
     ORDER BY wc.week_end
  LOOP
    BEGIN
      PERFORM public.weekly_challenge_settle(v_id);
      v_apurados := v_apurados + 1;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'apuracao do duelo semanal % falhou: %', v_id, SQLERRM;
    END;
  END LOOP;

  RETURN jsonb_build_object('success', true, 'settled', v_apurados);
END;
$fn$;

-- 4) Permissoes --------------------------------------------------------------
REVOKE ALL ON FUNCTION public.weekly_challenge_start() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.weekly_challenge_settle(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.weekly_challenges_settle_vencidos() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.weekly_challenge_start() TO authenticated;
GRANT EXECUTE ON FUNCTION public.weekly_challenge_settle(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.weekly_challenges_settle_vencidos() TO service_role;

-- 5) Agendamento (cron.schedule faz upsert por nome) -------------------------
SELECT cron.schedule('weekly-challenge-settle', '10 3 * * *',
                     $$SELECT public.weekly_challenges_settle_vencidos();$$);