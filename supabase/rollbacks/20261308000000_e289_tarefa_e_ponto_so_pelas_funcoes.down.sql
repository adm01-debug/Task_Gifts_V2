-- Desfaz a 20261308000000_e289_tarefa_e_ponto_so_pelas_funcoes: devolve os
-- privilegios que o usuario logado tinha. Nao apaga nem altera dado algum.
-- Idempotente.

GRANT INSERT, UPDATE, DELETE
  ON public.external_tasks, public.task_scores, public.task_penalties,
     public.tarefa_pontuada
  TO authenticated;

GRANT EXECUTE ON FUNCTION public.complete_task_score(uuid, public.task_completion_status)
  TO authenticated;
