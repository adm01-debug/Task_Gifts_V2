CREATE OR REPLACE FUNCTION public.add_league_weekly_xp(p_user_id uuid DEFAULT NULL::uuid, p_xp integer DEFAULT NULL::integer)
 RETURNS TABLE(weekly_xp integer, week_start date)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_semana date := date_trunc(
    'week',
    (now() AT TIME ZONE 'America/Sao_Paulo')::date
  )::date;
  v_inicio timestamptz;
  v_alvo uuid := COALESCE(p_user_id, auth.uid());
  v_soma integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'add_league_weekly_xp: sessao expirada';
  END IF;

  IF v_alvo IS NULL THEN
    RAISE EXCEPTION 'add_league_weekly_xp: p_user_id obrigatorio';
  END IF;

  IF auth.uid() <> v_alvo AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'add_league_weekly_xp: so o proprio usuario ou admin';
  END IF;

  -- Inicio da semana corrente no fuso do produto, como instante absoluto.
  v_inicio := (v_semana::timestamp) AT TIME ZONE 'America/Sao_Paulo';

  SELECT COALESCE(SUM(g.amount), 0)::integer
    INTO v_soma
    FROM public.economy_grants g
   WHERE g.user_id = v_alvo
     AND g.credit = 'xp'
     AND g.created_at >= v_inicio;

  -- `p_xp` e' ignorado de proposito: o cliente nao escolhe o valor.
  RETURN QUERY
  UPDATE public.user_leagues ul
     SET weekly_xp = v_soma,
         week_start = v_semana
   WHERE ul.user_id = v_alvo
  RETURNING ul.weekly_xp, ul.week_start;
END;
$function$
