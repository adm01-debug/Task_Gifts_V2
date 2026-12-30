CREATE OR REPLACE FUNCTION public.fator_da_natureza(p_grau text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT CASE COALESCE(NULLIF(p_grau, ''), 'G1')
           WHEN 'G0'  THEN 0::numeric
           WHEN 'G1'  THEN 1.0
           WHEN 'G2a' THEN 1.0
           WHEN 'G2b' THEN 1.5
           WHEN 'G2c' THEN 2.0
           WHEN 'G3'  THEN 2.5
           WHEN 'G4'  THEN 5.0
           ELSE 1.0
         END;
$function$
