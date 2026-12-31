# Onda 4: Preparar a base do banco e dos dados (E081 a E090)

Objetivo: Regras, tabelas e cadastros de que as próximas ondas dependem. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

Linha cheia = depende de; linha tracejada = espera a decisão do dono.

```mermaid
graph LR
  E081 --> E082
  E086 --> E087
  E088 --> E092
  E089 --> E092
  E090 --> E092
  E091 --> E092
  E094 --> E095
  E098 --> E099
  E077 --> E100
  D20{{D20}} -.-> E096
  D21{{D21}} -.-> E097
  D22{{D22}} -.-> E098 & E099
  D23{{D23}} -.-> E100
  D24{{D24}} -.-> E101
  resto[todas as etapas da onda] --> E102
```

### E081 — Levar a entrada na liga para o servidor

- **Rastreio:** OBS-P07-01 (src/services/leaguesService.ts:141-147)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com E083–E085, E097
- **Objetivo de negócio:** A entrada na liga segue a mesma regra das outras contas do servidor.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** leaguesService.ts:115-165 insere a linha pelo navegador. Detalhe com o dono, fora do repositório público OBS-P07-01; reconfirmar antes de mexer. user_leagues tem UNIQUE(user_id).
- **Escopo — fazer:**
  1. Criar RPC entrar_na_liga() que usa auth.uid(), a liga de nível 1 e valores iniciais fixos, idempotente.
  2. Gravar também o histórico inicial nela.
  3. Trocar initializeUserLeague pela RPC, com o caminho antigo só para erro 42883.
  4. Escrever teste em scripts/db-tests e atualizar leaguesService.test.
- **Escopo — NÃO fazer:** Não aplicar em produção nesta etapa nem retirar permissão ainda.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_entrar_na_liga.sql`, `supabase/rollbacks/<nova>_entrar_na_liga.down.sql`, `src/services/leaguesService.ts`, `src/integrations/supabase/types.ts`, `scripts/db-tests/entrar-na-liga.sql` (⚠️ confirmar).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Teste de banco: duas chamadas deixam 1 linha com weekly_xp = 0
  - [ ] Teste de banco: chamada sem sessão é recusada
  - [ ] bun vitest run dos testes de liga verde
  - [ ] CI verde na PR; merge só na mesma janela de E082, porque a tela publicada depende do banco
  - [ ] Inventário: item segue aberto até E082
- **Evidência a anexar:** Saída do teste de banco · **Rollback:** Fechar a PR; nada foi aplicado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E082 — Aplicar a entrada na liga pelo servidor e retirar o caminho antigo

- **Rastreio:** OBS-P07-02 (banco de produção, tabela user_leagues), OBS-P07-01 (src/services/leaguesService.ts:141-147)
- **Onda / ordem:** onda 4 · depois de E081 · paralelizável com E083–E085, E097
- **Objetivo de negócio:** Ranking semanal com uma única origem.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Duas migrations: a RPC primeiro; com o front publicado, a retirada do caminho antigo. Item OBS-P07-02; reconfirmar antes de mexer.
- **Escopo — fazer:**
  1. Aplicar a RPC e confirmar a entrada de uma conta de teste na liga.
  2. Criar e aplicar a migration que deixa user_leagues com gravação só pelo servidor.
  3. Conferir que gestão por admin segue por RPC ou serviço; se usar escrita direta, criar RPC antes.
  4. Tirar do front o caminho antigo.
- **Escopo — NÃO fazer:** Não retirar a permissão antes de o front novo estar no ar.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_liga_so_pelo_servidor.sql`, `src/services/leaguesService.ts`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] SELECT has_table_privilege('authenticated','public.user_leagues','INSERT') = false
  - [ ] Conta nova abre /leagues e aparece na liga inicial
  - [ ] SELECT count(*) FROM user_leagues não diminui após a migration
  - [ ] Run do db-migrate com success e versão no ledger
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-P07-01, OBS-P07-02 → resolvido (E082)
- **Evidência a anexar:** Consultas antes e depois · **Rollback:** Aplicar os dois .down.sql · **Se travar:** registrar o erro aqui e parar (regra 11).

### E083 — Ligar os alertas de segurança gratuitos do GitHub e conferir os do Supabase

- **Rastreio:** PR-12 (docs/prod-readiness.md:101), AG-04 (docs/agentes/github-ci.md:41-42,54-55)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com E081, E082, E085, E086
- **Objetivo de negócio:** Segredo publicado por engano ou biblioteca vulnerável gera aviso.
- **Tipo:** config · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** API do GitHub em 31/12: varredura de segredos, bloqueio no envio e atualizações de segurança desligados; repositório público. A proteção de senha vazada do Supabase não pôde ser lida.
- **Escopo — fazer:**
  1. Ligar secret scanning, push protection e Dependabot security updates.
  2. Ler os avisos de segurança do projeto no Supabase e anotar os que restam.
  3. Ligar a proteção de senha vazada se o plano atual permitir sem custo.
  4. Atualizar github-ci.md.
- **Escopo — NÃO fazer:** Não fechar alerta encontrado sem tratar; não contratar plano.
- **Arquivos/objetos esperados:** `docs/agentes/github-ci.md`, configuração (⚠️ confirmar).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] GET do repositório mostra os três status = enabled
  - [ ] Lista de avisos do Supabase registrada com contagem por tipo
  - [ ] password_hibp_enabled = true ou registro de que exige plano pago
  - [ ] CI verde e PR mergeada na `main`, ou ajuste no painel lido de volta com data
  - [ ] Deploy confirmado (id) e comportamento conferido em produção
  - [ ] Inventário atualizado: PR-12, AG-04 → resolvido (E083)
- **Evidência a anexar:** Resposta da API (só os status) · **Rollback:** Desligar as opções na mesma tela · **Se travar:** registrar o erro aqui e parar (regra 11).

### E084 — Usar o nome atual da chave no teste autenticado do CI

- **Rastreio:** AG-13 (.github/workflows/ci.yml:224)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com E081, E082, E085, E086
- **Objetivo de negócio:** A sessão da conta de teste é encerrada ao fim de cada execução.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** ci.yml:224 lê VITE_SUPABASE_ANON_KEY; o passo seguinte (:240) já usa VITE_SUPABASE_PUBLISHABLE_KEY. tests/e2e/_apoio/sessao.ts:47 pula o encerramento quando a chave vem vazia.
- **Escopo — fazer:**
  1. Trocar o nome do segredo na linha 224.
  2. Fazer sessao.ts avisar no log quando não conseguir encerrar.
- **Escopo — NÃO fazer:** Não mudar o que o passo bloqueia nem imprimir valor.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`, `tests/e2e/_apoio/sessao.ts`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] grep -c "secrets.VITE_SUPABASE_ANON_KEY" .github/workflows/ci.yml = 0
  - [ ] Run da main: passo "E2E Autenticado" verde e sem o aviso de sessão não encerrada
  - [ ] CI verde e PR mergeada na `main`
  - [ ] Inventário atualizado: AG-13 → resolvido (E084)
- **Evidência a anexar:** Link do run · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E085 — Criar o serviço de administração de ciclos e perguntas da pesquisa

- **Rastreio:** OBS-E02M-05 (estado/02:622)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com E081–E084
- **Objetivo de negócio:** Base para o RH cuidar da pesquisa sem depender de programador.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** continuousEngagementService.ts só tem 4 RPCs de resposta. As políticas engagement_cycles_admin_all e engagement_question_pool_admin_all já dão ALL ao admin. Colunas do ciclo: title, starts_at, ends_at, questions_per_user, status, department_id.
- **Escopo — fazer:**
  1. Criar engagementAdminService: listar, criar, prorrogar e encerrar ciclo; listar, criar, editar e desativar pergunta com factor_id.
  2. Criar hooks com invalidação de cache e erro em português.
  3. Barrar no cliente data final menor que a inicial e dois ciclos ativos no mesmo recorte.
- **Escopo — NÃO fazer:** Não criar migration; não apagar pergunta já respondida, só desativar.
- **Arquivos/objetos esperados:** `src/services/engagementAdminService.ts` (novo), `src/hooks/useEngagementAdmin.ts` (novo), `src/test/engagementAdminService.test.ts` (novo).
- **Checklist de conclusão:**
  - [ ] `bunx vitest run src/test/engagementAdminService.test.ts` cobre criar, prorrogar, encerrar e sobreposição
  - [ ] `bunx tsc --noEmit` sem erro
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02M-05 → resolvido (E085)
- **Evidência a anexar:** Saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E086 — Preparar o avanço do desafio de evento sazonal pelo fato no banco

- **Rastreio:** OBS-E03-51 (planos/PLANO-190-ETAPAS-FRONTEND.md:931)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com E083, E084, E097, E100
- **Objetivo de negócio:** Evento sazonal passa a contar sozinho a atividade da pessoa.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Missão (20261301300000) e desafio semanal (20261289000000) já avançam pelo fato. No sazonal, seasonalEventsService.ts:118 envia p_increment e a função pede p_amount; incrementByMetricKey (:139) não tem chamador. Restante: OBS-E03-51 (detalhe com o dono, fora do repositório público; reconfirmar antes de mexer).
- **Escopo — fazer:**
  1. Migration no modelo de avancar_desafio_do_usuario: gatilhos em kudos, module_progress, quest_assignments e attendance_records avançam o desafio do evento aberto, uma vez por fato.
  2. Na mesma migration, concluir o que o item pede para as funções antigas.
  3. Apagar incrementProgress e incrementByMetricKey do serviço e updateProgress/resetChallenges do hook.
  4. Provar em scripts/db-tests; PR para o dono.
- **Escopo — NÃO fazer:** Não aplicar em produção; não mudar advance_mission nem prêmios.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>.sql`, `scripts/db-tests/desafio-sazonal.sql` (novo), `src/services/seasonalEventsService.ts`, `src/services/autoChallengesService.ts`, `src/hooks/useAutoChallenges.ts`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Postgres descartável: 1 kudos avança 1; repetir o fato avança 0; evento encerrado não avança
  - [ ] `rg -n "advance_challenge|advance_seasonal_challenge" src/services src/hooks` vazio
  - [ ] `npm test` com código 0
  - [ ] CI verde na PR; merge só na mesma janela de E087, porque a tela publicada depende do banco
  - [ ] Inventário: item segue aberto até E087
- **Evidência a anexar:** Saída do script de banco · **Rollback:** Fechar a PR; nada foi aplicado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E087 — Aplicar e conferir o avanço do desafio sazonal em produção

- **Rastreio:** OBS-E03-59 (planos/PLANO-190-ETAPAS-FRONTEND.md:931), OBS-E03-51 (planos/PLANO-190-ETAPAS-FRONTEND.md:931)
- **Onda / ordem:** onda 4 · depois de E086 · paralelizável com E093, E097, E100, E101
- **Objetivo de negócio:** A regra nova passa a valer antes do primeiro evento sazonal.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Depende da migration de E086 mergeada. Ela só entra por .github/workflows/db-migrate.yml (workflow_dispatch, check e depois apply).
- **Escopo — fazer:**
  1. Guardar pg_get_functiondef das funções alteradas.
  2. Rodar db-migrate com mode=check e depois apply, logo após o deploy do front.
  3. Com evento e conta de teste, dar 1 kudos e conferir o avanço; desativar o evento de teste em seguida.
- **Escopo — NÃO fazer:** Não abrir evento para colaboradores reais; usar conta de teste.
- **Arquivos/objetos esperados:** `.github/workflows/db-migrate.yml` (só execução).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Run do db-migrate com conclusão success
  - [ ] `select current_value from user_seasonal_progress` da conta de teste sobe exatamente 1
  - [ ] Reconferir OBS-E03-51 e registrar o resultado sem detalhar em público
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: OBS-E03-51, OBS-E03-59 → resolvido (E087)
- **Evidência a anexar:** Link do run e consulta antes/depois · **Rollback:** Reaplicar as definições guardadas e reverter a PR do front · **Se travar:** registrar o erro aqui e parar (regra 11).

### E088 — Preparar o progresso da meta calculado no banco

- **Rastreio:** E03-L535 (estado/03:535)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com E100, E101
- **Objetivo de negócio:** O percentual da meta sempre bate com os resultados-chave.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** goalsService.ts:195-220 atualiza o resultado, insere goal_updates sem checar erro (:209) e recalcula a meta em outra chamada (:225-252), sem transação. key_results não tem CHECK em target_value. Dados: 2 metas, 7 resultados, 0 alvo menor ou igual a zero.
- **Escopo — fazer:**
  1. Migration: gatilho em key_results (insert, update, delete) recalcula progress_percent, status e completed_at de goals com a mesma média ponderada.
  2. Gravar goal_updates no mesmo gatilho quando current_value mudar, com a nota recebida por RPC.
  3. CHECK target_value > 0.
  4. Tirar recalculateGoalProgress e o insert do cliente; PR aberta para o dono.
- **Escopo — NÃO fazer:** Não reabrir meta já concluída nem mudar o gatilho trg_desafio_goal.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>.sql`, `scripts/db-tests/progresso-da-meta.sql` (novo), `src/services/goalsService.ts`, `src/test/goalsService.test.ts`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Postgres descartável: 2 resultados com pesos 1 e 3, a 100% e 0%, dão 25
  - [ ] Postgres descartável: alvo 0 é recusado; excluir um resultado recalcula
  - [ ] Postgres descartável: 1 mudança gera 1 linha em goal_updates
  - [ ] CI verde na PR; merge só na mesma janela de E092, porque a tela publicada depende do banco
  - [ ] Inventário: item segue aberto até E092
- **Evidência a anexar:** Saída do script · **Rollback:** Fechar a PR; nada foi aplicado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E089 — Preparar o limite de uma resposta por pedido de feedback 360

- **Rastreio:** E03-L534 (estado/03:534)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com E100, E101
- **Objetivo de negócio:** Resumo do 360 não conta a mesma pessoa duas vezes.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** feedback_responses só tem chave primária. A trava é do navegador: submitFeedback consulta antes de inserir e latestResponsePerRequest (feedbackService.ts:84-101) descarta repetidas. Produção: 0 respostas, 0 repetidas.
- **Escopo — fazer:**
  1. Migration: índice único em feedback_responses(request_id).
  2. Em submitFeedback, tratar 23505 como já respondido e marcar o pedido como enviado.
  3. PR aberta para o dono.
- **Escopo — NÃO fazer:** Não remover latestResponsePerRequest nesta etapa.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>.sql`, `src/services/feedbackService.ts`, `src/test/feedbackService.test.ts`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Postgres descartável: segundo insert com o mesmo request_id falha com 23505
  - [ ] Teste vitest: erro 23505 termina em sucesso e sem segundo aviso
  - [ ] CI verde na PR; merge só na mesma janela de E092, porque a tela publicada depende do banco
  - [ ] Inventário: item segue aberto até E092
- **Evidência a anexar:** Saída dos dois testes · **Rollback:** Fechar a PR; nada foi aplicado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E090 — Preparar no banco o ranking de perguntas mais difíceis do quiz

- **Rastreio:** E03-L829 (estado/03:829)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com E101
- **Objetivo de negócio:** O ranking continua certo quando houver mais de 1.000 respostas.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** getHardestQuestions (quizStatsService.ts:91-150) baixa quiz_answers inteira e soma no navegador; a API corta em 1.000 linhas. Tela: QuizAdmin.tsx:132. get_quiz_category_stats já faz o mesmo tipo de soma no banco. 5 respostas hoje.
- **Escopo — fazer:**
  1. Migration: get_quiz_hardest_questions(p_limit) com as mesmas colunas e mínimo de 3 respostas, só para admin e gestor, no modelo de get_quiz_category_stats.
  2. Trocar o corpo de getHardestQuestions pela RPC, relançando o erro.
  3. PR aberta para o dono.
- **Escopo — NÃO fazer:** Não mudar o mínimo de 3 respostas nem a ordem.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>.sql`, `src/services/quizStatsService.ts`, `src/test/quizStatsService.test.ts`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Postgres descartável com 1.500 respostas: total devolvido igual ao count da tabela
  - [ ] Postgres descartável: papel employee recebe recusa
  - [ ] `rg -n "from\(.quiz_answers.\)" src/services/quizStatsService.ts` só em getQuestionStats
  - [ ] CI verde na PR; merge só na mesma janela de E092, porque a tela publicada depende do banco
  - [ ] Inventário: item segue aberto até E092
- **Evidência a anexar:** Saída do script · **Rollback:** Fechar a PR; nada foi aplicado · **Se travar:** registrar o erro aqui e parar (regra 11).
