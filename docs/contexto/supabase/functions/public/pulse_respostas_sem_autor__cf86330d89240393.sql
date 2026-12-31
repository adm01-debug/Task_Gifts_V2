CREATE OR REPLACE FUNCTION public.pulse_respostas_sem_autor(p_survey_id uuid)
 RETURNS SETOF jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) THEN
    RAISE EXCEPTION 'Sem permissão para ver os resultados da pesquisa' USING ERRCODE = '42501';
  END IF;
  -- Ordenar pelo conteudo esconde a ordem de chegada.
  RETURN QUERY
  SELECT r.answers FROM public.pulse_responses r
   WHERE r.survey_id = p_survey_id
   ORDER BY r.answers::text;
END;
$function$
