-- Etapa 196 do PLANO-200-ETAPAS-UX-NAVEGACAO.md: micro-feedback "Esta tela
-- ajudou?" (CES) por rota. Separado do eNPS (que mede a empresa, nao a tela).
--
-- Regras de privacidade: o autor do comentario NUNCA e exibido; o texto livre
-- e opcional, entra truncado em 280 caracteres e o autor pode apagar o proprio.

CREATE TABLE IF NOT EXISTS public.ux_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- `true` = ajudou, `false` = nao ajudou. Escala binaria de CES.
  ajudou boolean NOT NULL,
  route_pattern text NOT NULL,
  viewport text,
  release text,
  comentario text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ux_feedback_comentario_tamanho CHECK (comentario IS NULL OR char_length(comentario) <= 280)
);

CREATE INDEX IF NOT EXISTS ux_feedback_rota_idx ON public.ux_feedback (route_pattern, created_at DESC);
CREATE INDEX IF NOT EXISTS ux_feedback_autor_idx ON public.ux_feedback (user_id);

ALTER TABLE public.ux_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ux_feedback_insert_proprio" ON public.ux_feedback;
CREATE POLICY "ux_feedback_insert_proprio"
  ON public.ux_feedback FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "ux_feedback_select_proprio" ON public.ux_feedback;
CREATE POLICY "ux_feedback_select_proprio"
  ON public.ux_feedback FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "ux_feedback_delete_proprio" ON public.ux_feedback;
CREATE POLICY "ux_feedback_delete_proprio"
  ON public.ux_feedback FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

GRANT SELECT, INSERT, DELETE ON public.ux_feedback TO authenticated;
-- Leitura agregada do painel admin vem por role admin (RLS acima).
GRANT ALL ON public.ux_feedback TO service_role;
