-- Pesquisa rapida anonima: ninguem da gestao le quem respondeu.
--
-- A policy "Managers can view anonymous aggregated responses" dizia "agregado", mas
-- entregava a linha inteira de pulse_responses, com user_id, a todo admin e gestor.
-- Agora:
--   * pesquisa identificada (is_anonymous = false): a gestao continua lendo a linha;
--   * pesquisa anonima: so as respostas, sem autor, sem data e fora da ordem de
--     envio, pela funcao pulse_respostas_sem_autor();
--   * anonima com resposta nao vira identificada: quem respondeu foi avisado de
--     que era anonima.
CREATE OR REPLACE FUNCTION public.pulse_respostas_sem_autor(p_survey_id uuid)
RETURNS SETOF jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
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
$function$;

REVOKE ALL ON FUNCTION public.pulse_respostas_sem_autor(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pulse_respostas_sem_autor(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Managers can view anonymous aggregated responses" ON public.pulse_responses;
DROP POLICY IF EXISTS "Gestao le respostas de pesquisa identificada" ON public.pulse_responses;
CREATE POLICY "Gestao le respostas de pesquisa identificada" ON public.pulse_responses
  FOR SELECT TO authenticated
  USING (
    (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'))
    AND EXISTS (SELECT 1 FROM public.pulse_surveys s
                 WHERE s.id = pulse_responses.survey_id AND NOT s.is_anonymous)
  );

-- SECURITY DEFINER: sob a policy acima o proprio gestor nao enxergaria as respostas.
CREATE OR REPLACE FUNCTION public.pulse_mantem_anonimato()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF OLD.is_anonymous AND NOT NEW.is_anonymous
     AND EXISTS (SELECT 1 FROM public.pulse_responses r WHERE r.survey_id = OLD.id) THEN
    RAISE EXCEPTION 'Esta pesquisa já tem respostas anônimas e não pode virar identificada'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.pulse_mantem_anonimato() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_pulse_mantem_anonimato ON public.pulse_surveys;
CREATE TRIGGER trg_pulse_mantem_anonimato
  BEFORE UPDATE OF is_anonymous ON public.pulse_surveys
  FOR EACH ROW EXECUTE FUNCTION public.pulse_mantem_anonimato();
