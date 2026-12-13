CREATE OR REPLACE FUNCTION public._two_factor_sessao_atual()
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT coalesce(
    nullif(auth.jwt() ->> 'session_id', ''),
    'uid:' || coalesce(auth.uid()::text, '')
  );
$function$
