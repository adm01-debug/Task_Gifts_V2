# Onda 6: Entregar o que falta e tirar o que ninguém usa (E143 a E154)

Objetivo: Itens novos já previstos e código sem consumidor. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

### E143 — Apagar os utilitários de servidor sem nenhum uso

- **Rastreio:** OBS-E05-01 (estado/05:90), OBS-E05-02 (estado/05:12)
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E141, E142, E144, E145
- **Objetivo de negócio:** Menos código para manter e menos caminho falso para agentes.
- **Tipo:** edge · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** _shared/cache.ts não tem importador. Em _shared/webhookSecurity.ts, derivedIdempotencyKey (:119), claimIdempotency (:133) e as auxiliares até :205 só aparecem na definição; tarefa-eventos usa verifySignedWebhook e tem idempotência própria em evento_inbox.
- **Escopo — fazer:**
  1. Reconfirmar com rg que não há chamador.
  2. Apagar cache.ts e as funções de idempotência de webhookSecurity.ts.
  3. Atualizar a tabela _shared de docs/estado/05-edge-functions.md.
- **Escopo — NÃO fazer:** Não apagar verifySignedWebhook, computeHmacSha256 nem rate-limit.ts (usado por passkey-auth); não derrubar a tabela webhook_idempotency.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/cache.ts`, `supabase/functions/_shared/webhookSecurity.ts`, `docs/estado/05-edge-functions.md`.
- **Checklist de conclusão:**
  - [ ] rg "claimIdempotency|derivedIdempotencyKey|_shared/cache" supabase/functions devolve 0
  - [ ] deno test de tarefa-eventos verde
  - [ ] As funções republicadas aparecem ACTIVE
  - [ ] CI verde, PR mergeada e função publicada (run de deploy-edge-functions)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E05-01, OBS-E05-02 → resolvido (E143)
- **Evidência a anexar:** Saída do rg e do deno.yml · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E144 — Remover o relatório de outro sistema e o passo de CI que o gera

- **Rastreio:** E07-L206 (estado/07:206), E07-L259 (estado/07:259)
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E141–E143, E145
- **Objetivo de negócio:** CI mais rápido e repositório sem documento falso.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** ci.yml:242-252 roda npx md-to-pdf audit_report.md em toda PR, com continue-on-error, e :260 envia o PDF. O texto descreve uma loja de assinaturas digitais, não o Task Gifts. README.md:65-72, docs/agentes/github-ci.md e mapa-repo.md apontam para ele.
- **Escopo — fazer:**
  1. Apagar o passo Generate Audit PDF e a linha audit_report.pdf do upload.
  2. Apagar audit_report.md.
  3. Tirar as referências do README e dos dois guias.
  4. Conferir se SYSTEM_INVENTORY_AUDIT.md também é de outro sistema e, se for, apagar junto.
- **Escopo — NÃO fazer:** Não mexer nos demais artefatos (playwright-report, coverage).
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`, `audit_report.md`, `README.md`, `docs/agentes/github-ci.md`, `docs/agentes/mapa-repo.md`, `SYSTEM_INVENTORY_AUDIT.md` (⚠ confirmar).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] rg "md-to-pdf|audit_report" .github README.md docs/agentes devolve 0
  - [ ] O quality da PR termina sem o passo
  - [ ] O artefato ci-artifacts ainda traz playwright-report
  - [ ] CI verde e PR mergeada na `main`
  - [ ] Inventário atualizado: E07-L206, E07-L259 → resolvido (E144)
- **Evidência a anexar:** Duração do quality antes e depois · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E145 — Apagar o que sobrou da exportação de planilhas

- **Rastreio:** E03-L1193 (estado/03:1193), E03-L1196 (estado/03:1196), OBS-SV-06 (estado/03:1700)
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E141–E144
- **Objetivo de negócio:** Cumpre a ordem do dono: nenhuma tela exporta dado.
- **Tipo:** código-front · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Os botões saíram (#1248, #1249, #1256), o código não: boardStatsExport, bossHistoryExport, bossDepartmentComparisonExport sem importador; wagerIntegrityExport e goalBetHistoryCsv importados sem uso (WagerIntegrityCard.tsx:38-40, GoalBetHistoryPanel.tsx:6-8); wagerScheduleExport.ts:54 e :102 idem (WagerQuestionAdminPage.tsx:55-57).
- **Escopo — fazer:**
  1. Apagar os 5 módulos, seus testes e os imports parados.
  2. Em wagerScheduleExport, mover sanitizeExportedCell para wagerBulkImport.ts e apagar o resto.
  3. Ajustar os testes.
- **Escopo — NÃO fazer:** Não tocar em modeloImportacao.ts: baixar o modelo vazio de importação continua.
- **Arquivos/objetos esperados:** `src/lib/` (6 arquivos citados), `src/components/wager/WagerIntegrityCard.tsx`, `src/components/prediction/GoalBetHistoryPanel.tsx`, `src/pages/WagerQuestionAdminPage.tsx`, `src/lib/wagerBulkImport.ts`.
- **Checklist de conclusão:**
  - [ ] `ls src/lib | grep -iE "export|csv"` vazio
  - [ ] `rg -n "buildWagerIntegrityCsv|buildGoalBetHistoryCsv|buildWagerScheduleCsv" src` vazio
  - [ ] `npm run typecheck`, `npm run lint` e `npm test` com código 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY
  - [ ] Inventário atualizado: E03-L1193, E03-L1196, OBS-SV-06 → resolvido (E145)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E146 — Criar a primeira pesquisa trimestral de usabilidade

- **Rastreio:** UX-04 (docs/ux/kpis-navegacao.md:102-110,184)
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E147–E150
- **Objetivo de negócio:** Medir se a equipe acha o sistema fácil de usar.
- **Tipo:** operação · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D26
- **Contexto mínimo:** src/lib/sus.ts calcula a nota e SurveyCreator.tsx monta a pesquisa; pulse_surveys não tem nenhuma. Com menos de 5 respostas não se publica número.
- **Escopo — fazer:**
  1. Criar a pesquisa pelo modelo SUS em /surveys com 14 dias de prazo.
  2. Dono divulga à equipe.
  3. No fim, registrar a nota ou "sem massa" em kpis-navegacao.md.
- **Escopo — NÃO fazer:** Não publicar nota com menos de 5 respostas nem resposta individual.
- **Arquivos/objetos esperados:** `docs/ux/kpis-navegacao.md`.
- **Checklist de conclusão:**
  - [ ] SELECT count(*) FROM pulse_surveys com o modelo SUS = 1
  - [ ] Linha K6 da tabela preenchida com nota e total de respostas, ou "sem massa"
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: UX-04 → resolvido (E146)
- **Evidência a anexar:** Contagem de respostas e nota · **Rollback:** Encerrar a pesquisa pela tela · **Se travar:** registrar o erro aqui e parar (regra 11).

### E147 — Preparar a tabela de metas editáveis dos painéis

- **Rastreio:** OBS-E02-29 (estado/02:366)
- **Onda / ordem:** onda 6 · depois de E097 · paralelizável com E146, E150–E152
- **Objetivo de negócio:** Contrato pronto para o dono definir metas sem programador.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D21
- **Contexto mínimo:** Não existe tabela de metas de painel (só sla_targets). As chaves saem de src/lib/metasDosPaineis.ts (E097).
- **Escopo — fazer:**
  1. Tabela metas_paineis: chave PK, valor numeric > 0, atualizado_por, atualizado_em.
  2. RLS: SELECT para admin e gestor; escrita só admin.
  3. Semear com os valores do arquivo, ON CONFLICT DO NOTHING.
  4. Teste SQL das policies.
- **Escopo — NÃO fazer:** Não aplicar em produção.
- **Arquivos/objetos esperados:** `supabase/migrations/` (nova), `scripts/db-tests/` (novo).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Teste SQL: gestor lê e não escreve; colaborador não lê; admin escreve
  - [ ] Rodar a migration duas vezes no banco de teste não dá erro
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E148
- **Evidência a anexar:** PR com SQL e saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E148 — Aplicar a tabela de metas em produção

- **Rastreio:** OBS-E02-30 (estado/02:366), OBS-E02-29 (estado/02:366)
- **Onda / ordem:** onda 6 · depois de E147 · paralelizável com E146, E150–E152
- **Objetivo de negócio:** Metas passam a existir no banco.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D21
- **Contexto mínimo:** Depende da E147 mergeada; aplicação pelo db-migrate.yml.
- **Escopo — fazer:**
  1. Rodar check e conferir que só esta versão falta.
  2. Rodar apply.
  3. Consultar policies e contagem.
- **Escopo — NÃO fazer:** Não alterar valores à mão.
- **Arquivos/objetos esperados:** `.github/workflows/db-migrate.yml` (só execução).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] select count(*) from metas_paineis = nº de chaves do arquivo
  - [ ] relrowsecurity = true para metas_paineis
  - [ ] pg_policies lista SELECT (admin/gestor) e escrita (admin)
  - [ ] Run do db-migrate com success e versão no ledger
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02-29, OBS-E02-30 → resolvido (E148)
- **Evidência a anexar:** Saída das 3 consultas · **Rollback:** Migration com DROP TABLE metas_paineis (sem outro consumidor até a E149) · **Se travar:** registrar o erro aqui e parar (regra 11).

### E149 — Criar a tela de metas e ligar os painéis a ela

- **Rastreio:** E02-L366 (estado/02:366)
- **Onda / ordem:** onda 6 · depois de E148 · paralelizável com E146, E150–E152
- **Objetivo de negócio:** Dono muda uma meta e BI e executivo refletem na hora.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D21
- **Contexto mínimo:** Com metas_paineis no ar, os painéis ainda leem src/lib/metasDosPaineis.ts.
- **Escopo — fazer:**
  1. Hook useMetasDosPaineis: lê a tabela e cai no arquivo se falhar.
  2. Acrescentar o tipo da tabela em types.ts.
  3. Aba "Metas dos painéis" no /admin: lista, edição e validação > 0.
  4. BI, executivo e treinamento usam o hook; objetivos calculam pelo valor lido.
- **Escopo — NÃO fazer:** Não remover o arquivo: ele é o padrão de segurança.
- **Arquivos/objetos esperados:** `src/hooks/useMetasDosPaineis.ts` (novo), `src/components/admin/MetasDosPaineis.tsx` (novo), `src/pages/AdminPanel.tsx`, `src/pages/BIDashboard.tsx`, `src/pages/ExecutiveDashboard.tsx`.
- **Checklist de conclusão:**
  - [ ] Teste: mudar level5_plus para 30 altera a meta nas 2 telas
  - [ ] Teste: erro de leitura usa o valor do arquivo
  - [ ] Em produção, salvar uma meta muda atualizado_em na tabela
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L366 → resolvido (E149)
- **Evidência a anexar:** PR, testes e consulta da linha alterada · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E150 — Pôr no ar o piloto de Pergunta do Dia e Batalha de Chefão

- **Rastreio:** E02-L478 (estado/02:478), E02-L519 (estado/02:519)
- **Onda / ordem:** onda 6 · depois de E100 · paralelizável com E146–E149
- **Objetivo de negócio:** Primeiro mês com atividade diária e um desafio por departamento.
- **Tipo:** operação · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D23
- **Contexto mínimo:** wager_questions=0 e boss_battles=0; telas prontas em /pergunta-do-dia/admin (importador CSV) e /chefao. Ambas dão moedas, então o orçamento precisa do sim do dono.
- **Escopo — fazer:**
  1. Redigir CSV com 20 perguntas (dias úteis) e pedir aprovação.
  2. Importar pela tela com prévia.
  3. Convocar 1 batalha para 1 departamento com a recompensa aprovada.
  4. Após 7 dias, medir participação.
- **Escopo — NÃO fazer:** Não passar do orçamento aprovado; não pôr nome de pessoa em pergunta.
- **Arquivos/objetos esperados:** `docs/conteudo/pergunta-do-dia-piloto.csv` (novo).
- **Checklist de conclusão:**
  - [ ] `select count(*) from wager_questions where scheduled_date>=current_date` = 20 no dia da carga
  - [ ] `select count(*) from boss_battles` ≥ 1
  - [ ] Após 7 dias, contagem de wager_entries registrada no relatório
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: E02-L478, E02-L519 → resolvido (E150)
- **Evidência a anexar:** Consultas e relatório de 7 dias · **Rollback:** Apagar as perguntas futuras e encerrar a batalha pela tela · **Se travar:** registrar o erro aqui e parar (regra 11).

### E151 — Tirar o que sobrou da Lovable do login e do README

- **Rastreio:** E07-L233 (estado/07:233), OBS-F190-190 (planos/PLANO-190-ETAPAS-FRONTEND.md:7226)
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E147–E149, E152
- **Objetivo de negócio:** Ninguém mais segue um caminho de publicação que não existe.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D27
- **Contexto mínimo:** O botão Google depende de isFunctionDeployed("oauth-google") (Auth.tsx:357), sempre falso (loginGoogle190.test.ts:25). Auth.tsx:17,274 e src/integrations/lovable sobram, com @lovable.dev/cloud-auth-js em package.json:49. README.md:15-84 ensina a editar e publicar pela Lovable.
- **Escopo — fazer:**
  1. Se a decisão for não ter Google: apagar botão, handler, integrations/lovable e a dependência.
  2. Reescrever README.md:11-84: clonar, bun install, PR e publicação pela Vercel.
  3. Ajustar loginGoogle190.test.ts para travar a ausência.
- **Escopo — NÃO fazer:** Se o dono quiser Google, não executar: vira integração própria pelo Supabase Auth. Não mexer no login por senha nem por passkey.
- **Arquivos/objetos esperados:** `src/pages/Auth.tsx`, `src/integrations/lovable/`, `package.json`, `bun.lock`, `README.md`, `src/test/loginGoogle190.test.ts`.
- **Checklist de conclusão:**
  - [ ] rg -i "lovable" src package.json README.md devolve 0
  - [ ] Login por senha da conta E2E passa em autenticado.spec.ts
  - [ ] Em produção, /auth abre sem erro no console
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E07-L233, OBS-F190-190 → resolvido (E151)
- **Evidência a anexar:** Saída do rg e do E2E · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E152 — Resolver o aviso por e-mail de aparelho novo

- **Rastreio:** E05-L57 (estado/05:57), E06-L41 (estado/06:41), E06-L43 (estado/06:43)
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E147–E149, E151
- **Objetivo de negócio:** O sistema só promete o aviso que de fato entrega.
- **Tipo:** edge · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D28
- **Contexto mínimo:** detect-new-device/index.ts:106 só envia com RESEND_API_KEY, ausente, e :174 usa o remetente de teste do Resend. É o único e-mail do sistema. new_device_alerts só é ouvida em SecurityDashboard.tsx:54, tela de admin: o dono da conta não é avisado por nenhum caminho.
- **Escopo — fazer:**
  1. Se a decisão for (A): remover o bloco de e-mail (:106 em diante) e inserir uma linha em notifications para o dono da conta.
  2. Se for (B): fazer o mesmo e trocar o remetente por endereço do domínio verificado e tratar resposta diferente de 2xx como falha.
  3. Teste Deno do caminho escolhido.
- **Escopo — NÃO fazer:** Não cadastrar chave sem o sim do dono; não mandar e-mail para colaborador no teste.
- **Arquivos/objetos esperados:** `supabase/functions/detect-new-device/index.ts`, `supabase/functions/detect-new-device/` (teste novo).
- **Checklist de conclusão:**
  - [ ] rg "onboarding@resend.dev" supabase/functions devolve 0
  - [ ] deno test do caminho escolhido verde
  - [ ] Login da conta E2E em navegador novo gera 1 linha em notifications, visível no sino da própria conta
  - [ ] CI verde, PR mergeada e função publicada (run de deploy-edge-functions)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E05-L57, E06-L41, E06-L43 → resolvido (E152)
- **Evidência a anexar:** Consulta das duas linhas e saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E153 — Enviar alerta crítico para um canal fora do sistema

- **Rastreio:** E06-L52 (estado/06:52)
- **Onda / ordem:** onda 6 · depois de E059 · paralelizável com nenhuma
- **Objetivo de negócio:** Alerta grave chega mesmo com o Task Gifts fechado.
- **Tipo:** edge · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D29
- **Contexto mínimo:** dispatch-critical-alert/index.ts:57-58 e security-weekly-digest/index.ts:230 só enviam para fora com SLACK_ALERT_WEBHOOK_URL, ausente. Sem isso, o alerta só aparece em notifications.
- **Escopo — fazer:**
  1. Conforme a decisão, usar o canal escolhido; se for WhatsApp, usar o envio do Zapp já ligado (⚠ confirmar em supabase/functions/zapp-mensagens-canal).
  2. Enviar só título, gravidade e link, sem dado de pessoa.
  3. Registrar falha do canal sem impedir a notificação no app.
  4. Teste Deno com o canal simulado e com o canal fora do ar.
- **Escopo — NÃO fazer:** Não criar segundo gatilho; não mandar para grupo que não seja o escolhido pelo dono.
- **Arquivos/objetos esperados:** `supabase/functions/dispatch-critical-alert/index.ts`, `supabase/functions/security-weekly-digest/index.ts`.
- **Checklist de conclusão:**
  - [ ] deno test: canal fora do ar ainda grava a notificação no app
  - [ ] 1 alerta de teste marcado como TESTE chega ao canal escolhido
  - [ ] O alerta de teste fica is_resolved = true ao final
  - [ ] CI verde, PR mergeada e função publicada (run de deploy-edge-functions)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E06-L52 → resolvido (E153)
- **Evidência a anexar:** Captura da mensagem de teste · **Rollback:** Remover a configuração do canal e reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E154 — Verificar em produção a onda 6

- **Rastreio:** todos os IDs fechados na onda 6 (80, ver matriz)
- **Onda / ordem:** onda 6 · depois de todas as etapas da onda · paralelizável com nenhuma
- **Objetivo de negócio:** Entregar o que falta e tirar o que ninguém usa, com prova.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Evidências nas etapas da onda. Comparar com docs/plano-execucao-2026-12-25/retrato-inicial.md.
- **Escopo — fazer:**
  1. Repetir em produção os itens de checklist que falam de produção nas etapas da onda.
  2. Anotar o que ficou ⛔ e por qual decisão.
- **Escopo — NÃO fazer:** Não corrigir o que reprovar: reabrir a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`.
- **Checklist de conclusão:**
  - [ ] Etapas E132 a E153: cada uma ✅ ou ⛔ com a decisão que falta
  - [ ] Uma evidência de produção por etapa que mudou comportamento
  - [ ] `select count(*) from cron.job_run_details where status='failed' and start_time>now()-interval '24 hours'` não maior que no retrato inicial
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** Tabela etapa × evidência · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).
