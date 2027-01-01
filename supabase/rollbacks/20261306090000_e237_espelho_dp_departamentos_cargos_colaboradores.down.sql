-- Volta ao estado anterior a 20261306090000 (E237): o espelho do Departamento
-- Pessoal sai e os departamentos voltam a ser criados/editados/excluidos pela
-- administracao na tela, como antes.
-- Ordem: funcoes, policies novas, tabelas novas, colunas novas, policy antiga.
\set ON_ERROR_STOP on
BEGIN;

-- 1) Funcoes do espelho
DROP FUNCTION IF EXISTS public.dp_espelho_atualizar(jsonb, text);
DROP FUNCTION IF EXISTS public.dp_espelho_retrato();
DROP FUNCTION IF EXISTS public.dp_espelho_trava();

-- 2) Tabelas novas (e policies/grants que estao nelas)
DROP TABLE IF EXISTS public.dp_espelho_execucoes;
DROP TABLE IF EXISTS public.dp_cargos;

-- 3) Colunas novas em tabelas existentes
DROP INDEX IF EXISTS public.colaboradores_sem_conta_dp_cargo_idx;
ALTER TABLE public.colaboradores_sem_conta DROP COLUMN IF EXISTS dp_cargo_id;
ALTER TABLE public.colaboradores_sem_conta DROP COLUMN IF EXISTS atualizado_em;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.departments'::regclass
       AND conname = 'departments_dp_departamento_id_key'
  ) THEN
    ALTER TABLE public.departments DROP CONSTRAINT departments_dp_departamento_id_key;
  END IF;
END $$;
ALTER TABLE public.departments DROP COLUMN IF EXISTS dp_departamento_id;
ALTER TABLE public.departments DROP COLUMN IF EXISTS origem;
ALTER TABLE public.departments DROP COLUMN IF EXISTS atualizado_em;

-- 4) Volta a policy antiga de escrita e os grants de gerenciamento
DROP POLICY IF EXISTS "Admins can manage departments" ON public.departments;
CREATE POLICY "Admins can manage departments"
  ON public.departments FOR ALL
  TO public
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

GRANT INSERT, UPDATE, DELETE ON public.departments TO authenticated;

COMMIT;