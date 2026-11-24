-- pdi_mentors nasceu sem policy de DELETE (RLS nega por padrao quando nao existe
-- policy), o que tornava impossivel remover um mentor de um PDI pela aplicacao.
-- Aditiva e idempotente: permite o dono do plano e o proprio mentor remova o vinculo.
DROP POLICY IF EXISTS "pdi_mentors_delete" ON public.pdi_mentors;

CREATE POLICY "pdi_mentors_delete"
  ON public.pdi_mentors
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = mentor_id
    OR EXISTS (
      SELECT 1
      FROM public.development_plans dp
      WHERE dp.id = pdi_mentors.plan_id
        AND dp.user_id = auth.uid()
    )
  );