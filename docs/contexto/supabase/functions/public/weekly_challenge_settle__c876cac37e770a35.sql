CREATE OR REPLACE FUNCTION public.weekly_challenge_settle(p_challenge_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
