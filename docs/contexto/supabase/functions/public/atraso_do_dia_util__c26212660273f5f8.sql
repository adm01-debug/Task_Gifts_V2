CREATE OR REPLACE FUNCTION public.atraso_do_dia_util(p_horas_uteis numeric, p_resposta_rapida boolean DEFAULT false, p_prazo_horas_uteis numeric DEFAULT NULL::numeric)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT CASE
           -- Tolerancia: ate 10% do prazo, minimo 15 min, maximo 1 h util.
           WHEN COALESCE(p_horas_uteis, 0) <= GREATEST(0.25, LEAST(1.0, COALESCE(p_prazo_horas_uteis, 10) * 0.10))
             THEN 0::numeric
           WHEN COALESCE(p_resposta_rapida, false) THEN
             CASE
               WHEN p_horas_uteis <= COALESCE(p_prazo_horas_uteis, 2) THEN 0.25
               WHEN p_horas_uteis <= 3 * COALESCE(p_prazo_horas_uteis, 2) THEN 0.5
               WHEN p_horas_uteis <= 10 THEN 1.0
               WHEN p_horas_uteis <= 18 THEN 1.5
               ELSE 2.0
             END
           ELSE
             CASE
               WHEN p_horas_uteis <= 4 THEN 0.25
               WHEN p_horas_uteis <= 10 THEN 0.5
               WHEN p_horas_uteis <= 20 THEN 1.0
               WHEN p_horas_uteis <= 30 THEN 1.5
               ELSE 2.0
             END
         END;
$function$
