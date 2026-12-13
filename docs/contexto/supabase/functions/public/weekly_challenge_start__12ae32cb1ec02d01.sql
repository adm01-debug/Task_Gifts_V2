CREATE OR REPLACE FUNCTION public.weekly_challenge_start()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
