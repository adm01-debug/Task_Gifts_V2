-- E289 - o Task Gifts so pontua: nao cria, nao edita e nao conclui tarefa.
--
-- Tarefa e lancamento passam a ser gravados somente pelas funcoes do sistema:
--   - `aplicar_evento_tarefa` (aviso de conclusao do sistema dono);
--   - `apply_task_penalty` (penalidade manual do gestor, que tem tela).
-- As duas rodam como dono das tabelas e nao dependem destes privilegios.
-- A `tarefa_pontuada` nasceu so com leitura prevista (20261307000000), mas
-- herdou a escrita dos privilegios padrao.
-- A leitura nao muda. Nenhuma policy, linha ou coluna e alterada.
--
-- Idempotente. Desfazer em supabase/rollbacks/ com o mesmo nome.

REVOKE INSERT, UPDATE, DELETE, TRUNCATE
  ON public.external_tasks, public.task_scores, public.task_penalties,
     public.tarefa_pontuada
  FROM PUBLIC, anon, authenticated;

-- A conclusao acontece no sistema dono: nenhuma tela chama esta funcao.
REVOKE EXECUTE ON FUNCTION public.complete_task_score(uuid, public.task_completion_status)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_task_score(uuid, public.task_completion_status)
  TO service_role;
