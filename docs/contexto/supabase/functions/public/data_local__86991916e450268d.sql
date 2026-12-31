CREATE OR REPLACE FUNCTION public.data_local(p_quando timestamp with time zone)
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT (p_quando AT TIME ZONE 'America/Sao_Paulo')::date;
$function$
