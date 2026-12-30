CREATE OR REPLACE FUNCTION public.faixa_do_peso(p_soma integer)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT CASE
           WHEN COALESCE(p_soma, 0) BETWEEN 0 AND 1 THEN 1
           WHEN p_soma BETWEEN 2 AND 3 THEN 2
           WHEN p_soma BETWEEN 4 AND 5 THEN 3
           WHEN p_soma BETWEEN 6 AND 7 THEN 4
           WHEN p_soma >= 8 THEN 5
           ELSE 1
         END;
$function$
