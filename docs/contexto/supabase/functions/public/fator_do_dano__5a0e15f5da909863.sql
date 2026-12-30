CREATE OR REPLACE FUNCTION public.fator_do_dano(p_dano smallint)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT CASE COALESCE(p_dano, 0)
           WHEN 0 THEN 1.0
           WHEN 1 THEN 1.5
           WHEN 2 THEN 2.0
           WHEN 3 THEN 3.0
           WHEN 4 THEN 4.0
           ELSE 1.0
         END;
$function$
