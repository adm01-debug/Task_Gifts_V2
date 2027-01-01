-- Desfazer de 20261305160000_rito_da_natureza_do_atraso.sql
-- As funcoes do rito, a tabela de melhoria e as colunas novas saem. Nenhum dado
-- de atraso_pendente_do_gestor ou extrato_pontos e apagado: so as colunas do rito.
BEGIN;

DROP FUNCTION IF EXISTS public.meus_ritos_pendentes();
DROP FUNCTION IF EXISTS public.ritos_a_julgar(integer);
DROP FUNCTION IF EXISTS public.vencer_ritos_do_atraso();
DROP FUNCTION IF EXISTS public.estornar_da_tarefa(uuid, text, text, boolean);
DROP FUNCTION IF EXISTS public.julgar_contestacao_do_atraso(uuid, boolean, text);
DROP FUNCTION IF EXISTS public.estornar_perda_do_atraso(uuid, text, uuid, text);
DROP FUNCTION IF EXISTS public.contestar_atraso(uuid, text, text);
DROP FUNCTION IF EXISTS public.confirmar_grau_do_atraso(uuid, boolean, text);
DROP FUNCTION IF EXISTS public.decidir_atraso(uuid, text, text, boolean, text);
DROP FUNCTION IF EXISTS public.manifestar_no_atraso(uuid, text, text, boolean, text);
DROP FUNCTION IF EXISTS public.propor_grau_do_atraso(uuid, text, text, text);
DROP FUNCTION IF EXISTS public.dossie_do_atraso(uuid);
DROP FUNCTION IF EXISTS public.lancar_perda_do_atraso(uuid, text, text, boolean);
DROP FUNCTION IF EXISTS public.perda_do_atraso(uuid, text);
DROP FUNCTION IF EXISTS public.regra_de_pontos_em_vigor();
DROP FUNCTION IF EXISTS public.perfil_publico(uuid[]);
DROP FUNCTION IF EXISTS public.grau_exige_ouvida(text);
DROP FUNCTION IF EXISTS public.grau_exige_segunda_pessoa(text);
DROP FUNCTION IF EXISTS public.pode_ser_segunda_pessoa(uuid);
DROP FUNCTION IF EXISTS public.concluir_melhoria_do_rito(uuid, text);
DROP FUNCTION IF EXISTS public.melhorias_do_rito_para_mim();
DROP FUNCTION IF EXISTS public.classificar_atraso_da_tarefa(uuid, text, text);
DROP FUNCTION IF EXISTS public.atrasos_a_classificar(integer);
DROP FUNCTION IF EXISTS public.abrir_atraso_do_gestor(text, text, uuid, uuid, text, numeric, smallint, text);
DROP FUNCTION IF EXISTS public.meu_extrato_de_pontos(integer);

DROP TABLE IF EXISTS public.rito_da_natureza_melhoria;

DROP INDEX IF EXISTS public.atraso_pendente_do_gestor_contestar_idx;
DROP INDEX IF EXISTS public.atraso_pendente_do_gestor_julgar_idx;
DROP INDEX IF EXISTS public.atraso_pendente_do_gestor_rito_idx;

ALTER TABLE public.atraso_pendente_do_gestor
  DROP CONSTRAINT IF EXISTS atraso_pendente_do_gestor_etapa_ck,
  DROP CONSTRAINT IF EXISTS atraso_pendente_do_gestor_resultado_ck;

DROP POLICY IF EXISTS atraso_pendente_dono_le ON public.atraso_pendente_do_gestor;
CREATE POLICY atraso_pendente_dono_le
  ON public.atraso_pendente_do_gestor FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'manager')
  );

DROP POLICY IF EXISTS extrato_pontos_do_dono ON public.extrato_pontos;
CREATE POLICY extrato_pontos_do_dono
  ON public.extrato_pontos FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'manager')
  );
ALTER TABLE public.atraso_pendente_do_gestor
  DROP CONSTRAINT IF EXISTS atraso_pendente_do_gestor_gestor_id_fkey,
  DROP COLUMN IF EXISTS decidido_por_rito,
  DROP COLUMN IF EXISTS contestacao_motivo,
  DROP COLUMN IF EXISTS contestacao_resultado,
  DROP COLUMN IF EXISTS julgado_em,
  DROP COLUMN IF EXISTS julgado_por,
  DROP COLUMN IF EXISTS julgar_ate,
  DROP COLUMN IF EXISTS contestado_em,
  DROP COLUMN IF EXISTS contestacao_evidencia,
  DROP COLUMN IF EXISTS contestacao_texto,
  DROP COLUMN IF EXISTS contrapor_ate,
  DROP COLUMN IF EXISTS confirmacao_texto,
  DROP COLUMN IF EXISTS confirmado_em,
  DROP COLUMN IF EXISTS confirmado_por,
  DROP COLUMN IF EXISTS melhoria_id,
  DROP COLUMN IF EXISTS causa_de_processo_texto,
  DROP COLUMN IF EXISTS ha_causa_de_processo,
  DROP COLUMN IF EXISTS sem_manifestacao,
  DROP COLUMN IF EXISTS manifestado_em,
  DROP COLUMN IF EXISTS manifestacao_evidencia,
  DROP COLUMN IF EXISTS manifestacao,
  DROP COLUMN IF EXISTS ouvir_ate,
  DROP COLUMN IF EXISTS proposto_em,
  DROP COLUMN IF EXISTS proposto_por,
  DROP COLUMN IF EXISTS proposta_evidencia,
  DROP COLUMN IF EXISTS proposta_motivo,
  DROP COLUMN IF EXISTS proposta_grau,
  DROP COLUMN IF EXISTS gestor_id,
  DROP COLUMN IF EXISTS etapa_do_rito;

DROP POLICY IF EXISTS atraso_pendente_dono_le ON public.atraso_pendente_do_gestor;
CREATE POLICY atraso_pendente_dono_le
  ON public.atraso_pendente_do_gestor FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'manager')
  );

DROP POLICY IF EXISTS extrato_pontos_do_dono ON public.extrato_pontos;
CREATE POLICY extrato_pontos_do_dono
  ON public.extrato_pontos FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'manager')
  );

COMMIT;
