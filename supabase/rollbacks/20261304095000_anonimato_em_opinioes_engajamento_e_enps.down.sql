-- Volta as policies de antes: a gestao le de novo o autor.
DROP TRIGGER IF EXISTS trg_mantem_anonimato ON public.opinions;
DROP TRIGGER IF EXISTS trg_mantem_anonimato ON public.enps_surveys;
DROP FUNCTION IF EXISTS public.mantem_anonimato_ja_prometido();
DROP POLICY IF EXISTS engagement_answers_admin_all ON public.engagement_answers;
DROP POLICY IF EXISTS engagement_answers_manager_select ON public.engagement_answers;
DROP POLICY IF EXISTS "View opinions" ON public.opinions;
DROP POLICY IF EXISTS "View opinion responses" ON public.opinion_responses;
DROP POLICY IF EXISTS "Responders can create responses" ON public.opinion_responses;
DROP POLICY IF EXISTS "Manage opinion tags" ON public.opinion_tags;
DROP POLICY IF EXISTS "Admin le respostas de eNPS identificado" ON public.enps_responses;
DROP POLICY IF EXISTS "Admins can view all responses" ON public.enps_responses;
DROP FUNCTION IF EXISTS public.enps_respostas(uuid);
CREATE POLICY engagement_answers_admin_all ON public.engagement_answers FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY engagement_answers_manager_select ON public.engagement_answers FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'manager'));
CREATE POLICY "View opinions" ON public.opinions FOR SELECT
  USING (sender_id = auth.uid() OR recipient_id = auth.uid()
         OR (recipient_type = 'hr' AND public.has_role(auth.uid(), 'admin'))
         OR (recipient_type = 'manager' AND public.has_role(auth.uid(), 'manager'))
         OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "View opinion responses" ON public.opinion_responses FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.opinions o WHERE o.id = opinion_responses.opinion_id
         AND (o.sender_id = auth.uid() OR o.recipient_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))));
CREATE POLICY "Responders can create responses" ON public.opinion_responses FOR INSERT
  WITH CHECK (auth.uid() = responder_id AND EXISTS (SELECT 1 FROM public.opinions o
         WHERE o.id = opinion_responses.opinion_id AND (o.recipient_id = auth.uid()
           OR (o.recipient_type = 'hr' AND public.has_role(auth.uid(), 'admin'))
           OR (o.recipient_type = 'manager' AND public.has_role(auth.uid(), 'manager')))));
CREATE POLICY "Manage opinion tags" ON public.opinion_tags FOR ALL
  USING (EXISTS (SELECT 1 FROM public.opinions o WHERE o.id = opinion_tags.opinion_id
         AND (o.recipient_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))));
CREATE POLICY "Admins can view all responses" ON public.enps_responses FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));
