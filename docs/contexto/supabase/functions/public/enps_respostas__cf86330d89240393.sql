CREATE OR REPLACE FUNCTION public.enps_respostas(p_survey_id uuid)
 RETURNS TABLE(score integer, category text, follow_up_answer text, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_anonima boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Sem permissão para ver as respostas do eNPS' USING ERRCODE = '42501';
  END IF;
  SELECT s.is_anonymous INTO v_anonima FROM public.enps_surveys s WHERE s.id = p_survey_id;
  RETURN QUERY
  SELECT x.nota, x.grupo, x.texto, x.quando
    FROM (SELECT r.score AS nota, r.category AS grupo, r.follow_up_answer AS texto,
                 CASE WHEN COALESCE(v_anonima, true)
                      THEN date_trunc('day', r.created_at AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'
                      ELSE r.created_at END AS quando
            FROM public.enps_responses r
           WHERE r.survey_id = p_survey_id) x
   ORDER BY x.quando DESC, x.nota DESC, x.texto;
END;
$function$
