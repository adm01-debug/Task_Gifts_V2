-- Volta ao estado anterior a 20261306090000 (E237): o espelho do Departamento
-- Pessoal sai e os departamentos voltam a ser criados/editados/excluidos pela
-- administracao na tela, como antes.
-- Ordem: funcoes, policies novas, tabelas novas, colunas novas, policy antiga.
\set ON_ERROR_STOP on
BEGIN;

-- 0) Conferencia: o desfazer nao apaga dado do espelho.
-- Depois de qualquer carga da rotina existem linhas em dp_espelho_execucoes
-- (historico), cargos em dp_cargos, cargo por pessoa em dp_colaborador.dp_cargo_id
-- e a ligacao departamento-original do DP em departments.dp_departamento_id.
-- Apagar isso perderia o espelho e as ligacoes sem volta; por isso, se houver
-- qualquer um desses dados, o desfazer para com RAISE EXCEPTION e o banco fica
-- como esta (o BEGIN e desfeito pelo ON_ERROR_STOP). Para desfazer de verdade,
-- esvazie antes o espelho pela propria rotina ou decida a mao o que guardar.
DO $$
DECLARE
  v_exec bigint := 0;
  v_cargos bigint := 0;
  v_dep_ligados bigint := 0;
  v_col_cargo bigint := 0;
BEGIN
  IF to_regclass('public.dp_espelho_execucoes') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.dp_espelho_execucoes' INTO v_exec;
  END IF;
  IF to_regclass('public.dp_cargos') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.dp_cargos' INTO v_cargos;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'departments'
                AND column_name = 'dp_departamento_id') THEN
    EXECUTE 'SELECT count(*) FROM public.departments WHERE dp_departamento_id IS NOT NULL' INTO v_dep_ligados;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'colaboradores_sem_conta'
                AND column_name = 'dp_cargo_id') THEN
    EXECUTE 'SELECT count(*) FROM public.colaboradores_sem_conta WHERE dp_cargo_id IS NOT NULL' INTO v_col_cargo;
  END IF;
  IF v_exec + v_cargos + v_dep_ligados + v_col_cargo > 0 THEN
    RAISE EXCEPTION 'desfazer E237 recusado: o espelho tem dado que nao volta (execucoes %, cargos %, departamentos ligados %, colaboradores com cargo %). Nada foi apagado.',
      v_exec, v_cargos, v_dep_ligados, v_col_cargo
      USING ERRCODE = '55000';
  END IF;
END $$;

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