-- Volta ao estado anterior: a gestao le de novo a linha inteira, com o autor.
DROP TRIGGER IF EXISTS trg_pulse_mantem_anonimato ON public.pulse_surveys;
DROP FUNCTION IF EXISTS public.pulse_mantem_anonimato();
DROP POLICY IF EXISTS "Gestao le respostas de pesquisa identificada" ON public.pulse_responses;
DROP POLICY IF EXISTS "Managers can view anonymous aggregated responses" ON public.pulse_responses;
CREATE POLICY "Managers can view anonymous aggregated responses" ON public.pulse_responses
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));
DROP FUNCTION IF EXISTS public.pulse_respostas_sem_autor(uuid);
