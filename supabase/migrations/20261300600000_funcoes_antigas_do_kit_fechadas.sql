-- ---------------------------------------------------------------------------
-- Funcoes antigas do kit `promo-tarefas` fechadas para o cliente
-- ---------------------------------------------------------------------------
-- O kit de tarefas externas tem duas geracoes de funcao no banco:
--
--   Viva (recebida pelo evento `tarefa-eventos` -> `aplicar_evento_tarefa`):
--     `aplicar_evento_tarefa`, `minhas_tarefas_externas()` — a primeira
--     credita sempre por `economy_credit`, com trava de reentrega por
--     `evento_inbox` e dedupe diario de atraso. A segunda e a leitura da tela
--     "Minhas tarefas" e exige `auth.uid()`.
--
--   Antigas (`complete_external_task`, `process_external_task`):
--     `complete_external_task` pagava `xp_reward`/`coin_reward` escrevendo
--     direto em `profiles.xp`/`profiles.coins`, sem `economy_credit`, sem
--     `economy_grants` e sem nenhuma trava de reentrega: chamar duas vezes a
--     mesma tarefa pagava duas vezes. `process_external_task` criava uma
--     segunda linha da mesma tarefa em `task_scores`, o que duplicava a
--     pontuacao (a versao viva deduplica por `tarefa_dono_id`).
--
-- Nenhuma das duas e chamada pelo app nem por edge function (a ponte viva e
-- `src/services/externalTaskService.ts`), e nenhuma tem grant para
-- `authenticated` — so `postgres` e `service_role`. Ainda assim, `service_role`
-- e a chave que qualquer integracao usa: deixar a funcao viva e deixar uma
-- segunda regra de pontuacao disponivel, mais frouxa que a oficial. Ela fica no
-- banco (comentada e registrada), mas sem grant, para nao ser usada por engano;
-- toda entrega nova passa pelo evento.
--
-- Nada e apagado: as definicoes continuam, com o comment explicando o motivo.
-- ---------------------------------------------------------------------------

revoke execute on function public.complete_external_task(text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.complete_external_task(text, text, text, jsonb) from service_role;
revoke execute on function public.process_external_task(uuid) from public, anon, authenticated;
revoke execute on function public.process_external_task(uuid) from service_role;

comment on function public.complete_external_task(text, text, text, jsonb) is
  'Codigo morto da primeira versao do kit promo-tarefas. Pagava profiles.xp/coins direto, sem ledger e sem trava de reentrega. Sem grant desde 20261299000000; a entrega viva vai pelo evento tarefa-eventos -> aplicar_evento_tarefa.';

comment on function public.process_external_task(uuid) is
  'Codigo morto da primeira versao do kit promo-tarefas. Criava linha duplicada em task_scores para a mesma tarefa. Sem grant desde 20261299000000; use o evento tarefa-eventos.';

notify pgrst, 'reload schema';