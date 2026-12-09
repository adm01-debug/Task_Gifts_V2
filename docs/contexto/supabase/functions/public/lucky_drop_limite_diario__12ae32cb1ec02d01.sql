CREATE OR REPLACE FUNCTION public.lucky_drop_limite_diario()
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT 3;
$function$
