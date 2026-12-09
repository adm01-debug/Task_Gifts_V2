CREATE OR REPLACE FUNCTION public.add_league_weekly_xp(p_user_id uuid, p_xp integer)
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
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'add_league_weekly_xp: sessao expirada';
  END IF;

  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'add_league_weekly_xp: p_user_id obrigatorio';
  END IF;

  IF auth.uid() <> p_user_id AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'add_league_weekly_xp: so o proprio usuario ou admin';
  END IF;

  IF p_xp IS NULL OR p_xp <= 0 THEN
    RAISE EXCEPTION 'add_league_weekly_xp: p_xp deve ser positivo';
  END IF;

  RETURN QUERY
  UPDATE public.user_leagues ul
     SET weekly_xp = CASE
           WHEN ul.week_start IS NOT NULL AND ul.week_start < v_semana THEN p_xp
           ELSE COALESCE(ul.weekly_xp, 0) + p_xp
         END,
         week_start = CASE
           WHEN ul.week_start IS NOT NULL AND ul.week_start < v_semana THEN v_semana
           ELSE ul.week_start
         END
   WHERE ul.user_id = p_user_id
  RETURNING ul.weekly_xp, ul.week_start;
END;
$function$
