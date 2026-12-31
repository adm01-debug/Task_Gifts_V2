-- Anonimato no canal de opinioes, na pesquisa continua e no eNPS.
--
-- As telas prometem anonimato e as funcoes ja escondem o autor, mas a tabela por
-- tras continuava aberta a gestao, com sender_id/user_id. Mesmo defeito que a
-- 20261304093000 corrige na pesquisa rapida.

-- 1) Pesquisa continua: a tela so usa as funcoes get_engagement_*_impl, que exigem
--    o minimo de respondentes. Ninguem le a tabela direto.
DROP POLICY IF EXISTS engagement_answers_admin_all ON public.engagement_answers;
DROP POLICY IF EXISTS engagement_answers_manager_select ON public.engagement_answers;

-- 2) Canal de opinioes: quem trata le a linha so quando ela e identificada; a
--    anonima chega por get_opinion_feed(), que ja tira o autor.
DROP POLICY IF EXISTS "View opinions" ON public.opinions;
CREATE POLICY "View opinions" ON public.opinions
  FOR SELECT TO authenticated
  USING (sender_id = auth.uid()
         OR (NOT is_anonymous AND public.can_handle_opinion(id, auth.uid())));

--    As policies abaixo consultavam opinions; sob a regra nova quem trata deixaria
--    de ver as anonimas, entao passam a usar can_handle_opinion (SECURITY DEFINER).
--    De quebra, a nota interna deixa de chegar a quem escreveu a opiniao.
DROP POLICY IF EXISTS "View opinion responses" ON public.opinion_responses;
CREATE POLICY "View opinion responses" ON public.opinion_responses
  FOR SELECT TO authenticated
  USING (public.can_handle_opinion(opinion_id, auth.uid())
         OR (NOT is_internal AND EXISTS (
               SELECT 1 FROM public.opinions o
                WHERE o.id = opinion_responses.opinion_id AND o.sender_id = auth.uid())));

DROP POLICY IF EXISTS "Responders can create responses" ON public.opinion_responses;
CREATE POLICY "Responders can create responses" ON public.opinion_responses
  FOR INSERT TO authenticated
  WITH CHECK (responder_id = auth.uid() AND public.can_handle_opinion(opinion_id, auth.uid()));

DROP POLICY IF EXISTS "Manage opinion tags" ON public.opinion_tags;
CREATE POLICY "Manage opinion tags" ON public.opinion_tags
  FOR ALL TO authenticated
  USING (public.can_handle_opinion(opinion_id, auth.uid()))
  WITH CHECK (public.can_handle_opinion(opinion_id, auth.uid()));

-- 3) eNPS: o admin le a linha so na pesquisa identificada; na anonima, as respostas
--    vem sem autor e com o dia no lugar da hora.
CREATE OR REPLACE FUNCTION public.enps_respostas(p_survey_id uuid)
RETURNS TABLE (score integer, category text, follow_up_answer text, created_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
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
$function$;

REVOKE ALL ON FUNCTION public.enps_respostas(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enps_respostas(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Admins can view all responses" ON public.enps_responses;
DROP POLICY IF EXISTS "Admin le respostas de eNPS identificado" ON public.enps_responses;
CREATE POLICY "Admin le respostas de eNPS identificado" ON public.enps_responses
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin')
         AND EXISTS (SELECT 1 FROM public.enps_surveys s
                      WHERE s.id = enps_responses.survey_id AND NOT s.is_anonymous));

-- 4) O que foi enviado como anonimo nao vira identificado depois.
CREATE OR REPLACE FUNCTION public.mantem_anonimato_ja_prometido()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF NOT (OLD.is_anonymous AND NOT NEW.is_anonymous) THEN
    RETURN NEW;
  END IF;
  -- Pesquisa sem resposta ainda pode mudar; opiniao ja nasce enviada.
  IF TG_TABLE_NAME = 'enps_surveys'
     AND NOT EXISTS (SELECT 1 FROM public.enps_responses r WHERE r.survey_id = OLD.id) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'O que foi respondido como anônimo não pode virar identificado' USING ERRCODE = '42501';
END;
$function$;

REVOKE ALL ON FUNCTION public.mantem_anonimato_ja_prometido() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_mantem_anonimato ON public.opinions;
CREATE TRIGGER trg_mantem_anonimato BEFORE UPDATE OF is_anonymous ON public.opinions
  FOR EACH ROW EXECUTE FUNCTION public.mantem_anonimato_ja_prometido();
DROP TRIGGER IF EXISTS trg_mantem_anonimato ON public.enps_surveys;
CREATE TRIGGER trg_mantem_anonimato BEFORE UPDATE OF is_anonymous ON public.enps_surveys
  FOR EACH ROW EXECUTE FUNCTION public.mantem_anonimato_ja_prometido();
