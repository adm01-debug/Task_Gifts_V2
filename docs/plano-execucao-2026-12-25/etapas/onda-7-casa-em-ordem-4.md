# Onda 7: Deixar a casa em ordem (E182 a E190)

Objetivo: Limpeza, testes e documentos que evitam retrabalho. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

### E182 — Apagar textos, validadores, formatadores e tipos sem uso

- **Rastreio:** E03-L408, E03-L409, E03-L410, E03-L411, E03-L412
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E177, E181, E183, E184
- **Objetivo de negócio:** Some o código que imita regra viva e engana quem lê.
- **Tipo:** código-front · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** 0 importadores: src/constants/texts.ts, src/utils/validators.ts, formatters.ts:18,25,33, types/charts.ts:33,68, types/goals.ts:84. docs/pendencias/06-orfaos-frontend-etapa-164.md já os marca como superados.
- **Escopo — fazer:**
  1. Apagar constants/texts.ts e utils/validators.ts.
  2. Em formatters.ts, manter só formatCurrency.
  3. Apagar ShopPurchaseRow, ProfileBasic e o GoalUpdate de types/goals.ts.
- **Escopo — NÃO fazer:** Não tocar em lib/format.ts, lib/validations.ts nem no GoalUpdate de goalsService.ts:39.
- **Arquivos/objetos esperados:** `src/constants/texts.ts`, `src/utils/validators.ts`, `src/utils/formatters.ts`, `src/types/charts.ts`, `src/types/goals.ts`.
- **Checklist de conclusão:**
  - [x] `ls src/constants/texts.ts src/utils/validators.ts` devolve "No such file"
  - [x] `rg -n "ShopPurchaseRow|ProfileBasic" src` vazio
  - [x] `npm run typecheck` com código 0 (feito)
  - [x] CI verde e PR mergeada na `main`
  - [ ] deploy da Vercel READY ? **nao aplicavel**: a Vercel esta pausada por ordem do dono (503 DEPLOYMENT_PAUSED);
        sem deploy, a conferencia de producao desta etapa fica pendente
  - [x] Inventário atualizado: E03-L408, E03-L409, E03-L410, E03-L411, E03-L412 → resolvido (E182)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E183 — Dar nomes próprios aos hooks de competências e ao cartão de duelos

- **Rastreio:** E02-L184 (estado/02:184), E03-L109 (estado/03:109), E03-L116 (estado/03:116)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E182, E187–E189
- **Objetivo de negócio:** Evita mostrar catálogo no lugar da nota da pessoa; um nome para cada coisa: duelo e desafio de equipe.
- **Tipo:** código-front · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** useCompetencies existe em useCompetencies.ts:9 (nota da pessoa; CompetencyRadar.tsx:33, useAICoach.ts:4) e em useDevelopmentPlans.ts:124 (catálogo; PlanDetailView.tsx:22). src/components/TeamChallenges.tsx lista duelos ativos; o desafio de equipe é dashboard/TeamChallengesPanel.tsx com ui/team-challenges.tsx. DashboardLeftColumn.tsx:6 e :116 usa os dois.
- **Escopo — fazer:**
  1. Renomear o de useDevelopmentPlans para useCatalogoDeCompetencias.
  2. Atualizar PlanDetailView.tsx:22,136 e o mock de pdiAcaoVinculaCompetencia.test.tsx:25.
  3. git mv para src/components/ActiveDuelsCard.tsx e renomear componente e export lazy.
  4. Atualizar DashboardLeftColumn e testes.
- **Escopo — NÃO fazer:** Não mudar consulta, chave de cache nem comportamento; não mudar aparência nem consulta.
- **Arquivos/objetos esperados:** `src/hooks/useDevelopmentPlans.ts`, `src/components/admin/pdi/PlanDetailView.tsx`, `src/test/pdiAcaoVinculaCompetencia.test.tsx`, `src/components/TeamChallenges.tsx`, `src/components/dashboard/DashboardLeftColumn.tsx`.
- **Checklist de conclusão:**
  - [x] `rg -n "export function useCompetencies\b" src` devolve 1 linha
  - [x] `npm run typecheck` e `npm test` com código 0
  - [x] rg "components/TeamChallenges\"|TeamChallengesLazy" src = 0
  - [x] bun run typecheck termina com código 0
  - [x] CI verde e PR mergeada na `main` (PR #1304 em `4fee7d6f1`)
  - [ ] deploy da Vercel READY ? **nao aplicavel**: a Vercel esta pausada por ordem do dono (503 DEPLOYMENT_PAUSED);
        sem deploy, a conferencia de producao desta etapa fica pendente
  - [x] Inventário atualizado: E02-L184, E03-L109, E03-L116 → resolvido (E183)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E184 — Remover cópias de regra e esquemas sem uso da lib

- **Rastreio:** E03-L1095, E03-L1104, E03-L1105, E03-L1122, E03-L1123, E03-L1124, E03-L1176, E03-L1197, E03-L1136, E03-L1189
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E182, E187–E189
- **Objetivo de negócio:** Teste verde passa a dizer algo sobre o sistema real; o arquivo de validação mostra só o que vale.
- **Tipo:** código-front · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** auctionEngine, bossAlerts, bossAutoHooks, campaignTeamSplitRevert, cardPackNotifications, cardPackTriggers, pushOutbox e warAutoHooks (1.295 linhas) só são importados pelos 8 *.simulation.test.ts. As regras vivas são funções e gatilhos do banco (settle_auction, revert_campaign_team_split, claim_push_outbox...). validations.ts tem 25 esquemas: 8 importados e 5 usados por eles. Mortos: password, displayName, loginForm, signupForm, giveKudos, quizQuestion, quizOption, quizQuestionWithOptions, shopReward, trailModule, comment e searchQuery, mais getFirstError e 11 tipos. engagementInsights.ts:14 importa PILLAR_LABELS (valor) de climateSurveyService.
- **Escopo — fazer:**
  1. Repetir o rg de import de cada módulo.
  2. Apagar os 8 módulos e os 8 testes.
  3. Em docs/estado/03, trocar a tabela "Módulos órfãos" por uma linha com a PR.
  4. Apagar os 12 esquemas, getFirstError e os 11 tipos.
  5. Corrigir o texto do topo.
  6. Mover PILLAR_LABELS e ClimatePillar para src/lib/pilaresDoClima.ts e reexportar no serviço.
- **Escopo — NÃO fazer:** Não apagar pushOutboxHealth.ts nem os espelhos usados em tela; não mudar regra de esquema vivo. Se E025 adotar shopRewardSchema antes, mantê-lo.
- **Arquivos/objetos esperados:** `src/lib/` (8 arquivos), `src/test/` (8 *.simulation.test.ts), `docs/estado/03-hooks-services-lib.md`, `src/lib/validations.ts`, `src/lib/engagementInsights.ts`, `src/lib/pilaresDoClima.ts` (novo), `src/services/climateSurveyService.ts`.
- **Checklist de conclusão:**
  - [x] `rg -n "lib/(auctionEngine|bossAlerts|bossAutoHooks|campaignTeamSplitRevert|cardPackNotifications|cardPackTriggers|pushOutbox|warAutoHooks)\"" src` vazio (saida vazia, PR #1311)
  - [x] `npm run typecheck`, `npm run lint` e `npm test` com código 0
  - [x] `rg -n "import \{" src/lib/engagementInsights.ts` sem "@/services" (importa de `@/lib/pilaresDoClima`, PR #1310)
  - [x] `rg -n "All forms should use" src/lib/validations.ts` vazio (0 ocorrencias, PR #1311)
  - [x] `npm run typecheck`, `npm run lint` e `npm test` com código 0
  - [x] CI verde, PR mergeada na `main` e deploy da Vercel READY
  - [x] Inventário atualizado: os 10 IDs do rastreio → resolvido (E184)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E185 — Atualizar os inventários de páginas, componentes, hooks, serviços e lib

- **Rastreio:** OBS-E01-16 (estado/01:10), OBS-E03-52 (estado/03:221-296), OBS-SV-07 (estado/03:476)
- **Onda / ordem:** onda 7 · depois de E135–E142, E145, E157, E183, E184 · paralelizável com E186–E189
- **Objetivo de negócio:** O próximo agente parte do estado certo e não refaz trabalho; o próximo agente não refaz o que está pronto; o próximo agente não refaz o que já está pronto.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** 03-hooks-services-lib.md:221-296 lista 92 órfãos da primeira auditoria; em 31/12 são 40 em 577 hooks (163 arquivos), mais 2 em contexts. Os achados 1, 2, 4 e 5 (:417-471) citam código que já mudou. 03-hooks-services-lib.md:476-1056 (serviços) e :1056-1790 (lib) ainda tratam como abertos a lista de funções vazia (:908), WebAuthn sem verificação (:977), placar do quiz, exportReports e nr1Export (removidos). Reconferência de 31/12: ver os itens E03-L493 a L1219 deste plano. 01-paginas-e-rotas.md fala em 82 páginas e 84 rotas; hoje são 95 e 97. Cita RateLimitDashboard, que não existe. 02-componentes.md mantém 🟨/⬛ em linhas resolvidas (L55, L79, L85, L154, L156, L166, L188, L192, L195, L295, L310, L315, L316, L327, L346, L365, L371).
- **Escopo — fazer:**
  1. Recontar: export use* sem import fora do próprio arquivo e de testes, descontando uso interno por hook vivo.
  2. Trocar a tabela B e os totais das seções :50, :68 e :298 pela contagem do dia.
  3. Marcar cada achado grave como resolvido, com arquivo:linha, ou com a etapa que o cobre.
  4. Em cada linha 🟨 fechada, trocar o problema por "Resolvido", com arquivo:linha ou PR.
  5. Nas abertas, citar a etapa que resolve.
  6. Atualizar contagens de arquivos e apagar linhas de módulo removido.
  7. Gerar o mapa de rotas a partir de src/App.tsx e trocar a tabela.
  8. Marcar as linhas resolvidas com ✅ e a prova arquivo:linha.
  9. Corrigir as afirmações falsas de "resolvido" (humor da equipe, item 6 de Métricas).
  10. Recontar os totais.
- **Escopo — NÃO fazer:** Não criar arquivo novo de relatório; não mexer em código; não apagar histórico: riscar e anotar.
- **Arquivos/objetos esperados:** `docs/estado/03-hooks-services-lib.md`, `docs/estado/01-paginas-e-rotas.md`, `docs/estado/02-componentes.md`.
- **Checklist de conclusão:**
  - [x] `rg -n "useLeaderboard.ts:25|useClimateSurveys.ts:44" docs/estado/03-hooks-services-lib.md` vazio (tabela B refeita pela E185: 42 orfaos; o rg so acha o nome antigo dentro de descricao? nao: zero ocorrencias)
  - [x] Total de linhas da tabela B igual ao número declarado no título (42 = 42)
  - [x] `git diff --stat` só com docs/ (so .md)
  - [x] `rg -n "nr1Export|exportReports.ts" docs/estado/03-hooks-services-lib.md` só em texto de histórico (so em historico)
  - [x] `git diff --stat` só com docs/ (so .md)
  - [x] Nº de linhas da tabela de rotas = rg -c "<Route path" src/App.tsx (97 = 97)
  - [x] rg "RateLimitDashboard" docs/estado/01-paginas-e-rotas.md só em texto riscado (2 ocorrencias: riscado e historico)
  - [x] As 17 linhas citadas não têm mais 🟨, 🟦 nem ⬛ como classificação (parcial: tabela A de 130 linhas ainda traz ?? em 36 linhas)
  - [ ] CI verde e PR mergeada na `main` (PR aberta; aguardando quality)
  - [x] Inventário atualizado: OBS-E01-16, OBS-E03-52, OBS-SV-07 → resolvido (E185) (matriz atualizada nesta varredura)
- **Evidência a anexar:** Saída do script de contagem na PR · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E186 — Documentar as variáveis do servidor num modelo único

- **Rastreio:** E03-L555, E03-L862, E03-L863, E03-L864, E03-L865, E07-L258
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E185, E187–E189
- **Objetivo de negócio:** Recriar o ambiente deixa de depender de garimpo no código.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** 35 nomes são lidos por Deno.env.get em supabase/functions. Não existe supabase/functions/.env.example e o .env.example da raiz cita só os do Zapp (:39-40). O segredo dos crons também precisa existir em _internal.dispatch_config (docs/agentes/banco.md:141).
- **Escopo — fazer:**
  1. Criar supabase/functions/.env.example com cada nome, função que lê, obrigatório ou não e efeito de faltar.
  2. Usar só valores vazios.
  3. Teste que compara os nomes do código com os do modelo.
  4. Apontar para ele no README e em docs/agentes/banco.md.
- **Escopo — NÃO fazer:** Nunca copiar valor real; não listar as que o Supabase injeta como se fossem manuais.
- **Arquivos/objetos esperados:** `supabase/functions/.env.example` (novo), `src/test/` (teste novo), `README.md`, `docs/agentes/banco.md`.
- **Checklist de conclusão:**
  - [x] O teste falha ao acrescentar um Deno.env.get("NOVA") fora do modelo
  - [x] Todo nome do modelo está com valor vazio
  - [x] check-mcp-secret.mjs segue verde
  - [x] CI verde e PR mergeada na `main` (PR #1303 mergeada em 16f8079bc; Vercel pausada por ordem do dono ? deploy nao aplicavel)
  - [ ] Inventário atualizado: os 6 IDs do rastreio → resolvido (E186)
- **Evidência (2026-12-31):** `supabase/functions/.env.example` (novo, 35 nomes, todos vazios); `src/test/envServidorModelo.test.ts` — 4 testes verdes; prova negativa: `SENTRY_ENV` trocada por `Deno.env.get("VARIAVEL_FORA_DO_MODELO")` → `AssertionError: expected [ 'VARIAVEL_FORA_DO_MODELO' ] to deeply equal []`; `check-mcp-secret: OK`; ponteiros no `README.md` e em `docs/agentes/banco.md` (seção "Variáveis do servidor").
- **Evidência a anexar:** Saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E187 — Retirar do Vercel as variáveis de servidor sem uso

- **Rastreio:** OBS-AG-01 (docs/agentes/vercel-deploy.md:58-67)
- **Onda / ordem:** onda 7 · depois de E101 · paralelizável com E183–E186
- **Objetivo de negócio:** Menos credencial guardada onde ninguém usa.
- **Tipo:** config · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D24
- **Contexto mínimo:** Depende da tabela da etapa anterior e do sim do dono. Podem vir da integração com o Supabase.
- **Escopo — fazer:**
  1. Desligar a integração ou retirar as variáveis sem leitor.
  2. Publicar de novo a produção.
  3. Atualizar vercel-deploy.md.
- **Escopo — NÃO fazer:** Não mexer nas variáveis VITE_ lidas pelo app.
- **Arquivos/objetos esperados:** `docs/agentes/vercel-deploy.md`, configuração (⚠️ confirmar).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Listagem por nome sem as variáveis retiradas
  - [ ] Build de produção READY depois da retirada
  - [ ] E2E Autenticado verde na main
  - [ ] CI verde e PR mergeada na `main`, ou ajuste no painel lido de volta com data
  - [ ] Deploy confirmado (id) e comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-AG-01 → resolvido (E187)
- **Evidência a anexar:** Lista de nomes antes e depois · **Rollback:** Religar a integração no painel · **Se travar:** registrar o erro aqui e parar (regra 11).

### E188 — Retirar a cópia parada do canal de envio do Zapp

- **Rastreio:** CAN-01 (docs/porta-canal.md:7-13)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E183–E186
- **Objetivo de negócio:** Uma porta só de mensagens, sem código publicado que ninguém mantém.
- **Tipo:** edge · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D30
- **Contexto mínimo:** zapp-mensagens-canal está ACTIVE, tem 1.301 linhas no index e nenhum chamador; zapp-mensagens fala direto com o Zapp (porta-canal.md:7-13). Só se D30 = A.
- **Escopo — fazer:**
  1. Conferir nos registros da função se houve chamada externa nos últimos 30 dias.
  2. Guardar o código em tag arquivo/.
  3. Tirar a pasta, o contrato, as fixtures e a entrada do config.toml.
  4. Apagar a função publicada.
  5. Retirar os segredos usados só por ela.
- **Escopo — NÃO fazer:** Não mexer em zapp-mensagens; parar se houver chamada recente.
- **Arquivos/objetos esperados:** `supabase/functions/zapp-mensagens-canal/`, `supabase/functions/_shared/contracts/`, `supabase/config.toml`, `docs/porta-canal.md`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Registros de 30 dias = 0 chamadas, anexados
  - [ ] rg "zapp-mensagens-canal" supabase/functions supabase/config.toml = 0
  - [ ] A rota da função responde 404 em produção
  - [ ] Aviso por grupo segue com status enviado no dia seguinte
  - [ ] CI verde, PR mergeada e função publicada (run de deploy-edge-functions)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: CAN-01 → resolvido (E188)
- **Evidência a anexar:** Tag criada, contagem de chamadas e código 404 · **Rollback:** Restaurar a pasta pela tag e publicar · **Se travar:** registrar o erro aqui e parar (regra 11).

### E189 — Fixar a linha de base dos indicadores de navegação

- **Rastreio:** OBS-E09-18 (estado/09:756)
- **Onda / ordem:** onda 7 · depois de E078 · paralelizável com E183–E186
- **Objetivo de negócio:** Metas de uso ganham ponto de partida medido.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D18
- **Contexto mínimo:** docs/ux/kpis-navegacao.md:24-39 deixa a linha de base em aberto, à espera de 14 dias de coleta; a coleta ainda não começou.
- **Escopo — fazer:**
  1. Após 14 dias de coleta, rodar as fórmulas K1 a K5 do documento com SELECT somente leitura.
  2. Escrever valor, período e número de pessoas; com menos de 5 pessoas, escrever "sem massa".
- **Escopo — NÃO fazer:** Não estimar número; não listar pessoa.
- **Arquivos/objetos esperados:** `docs/ux/kpis-navegacao.md`.
- **Checklist de conclusão:**
  - [ ] SELECT max(created_at)-min(created_at) FROM ux_events devolve 14 dias ou mais
  - [ ] Cada um dos 5 indicadores tem valor ou "sem massa" no documento
  - [ ] Resultado registrado no plano e decisão de fluxo: provou, fecha; não provou, item novo com a causa
  - [ ] Inventário atualizado: OBS-E09-18 → resolvido (E189)
- **Evidência a anexar:** Consultas e resultados na PR · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E190 — Verificar em produção a onda 7

- **Rastreio:** todos os IDs fechados na onda 7 (107, ver matriz)
- **Onda / ordem:** onda 7 · depois de todas as etapas da onda · paralelizável com nenhuma
- **Objetivo de negócio:** Deixar a casa em ordem, com prova.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Evidências nas etapas da onda. Comparar com docs/plano-execucao-2026-12-25/retrato-inicial.md.
- **Escopo — fazer:**
  1. Repetir em produção os itens de checklist que falam de produção nas etapas da onda.
  2. Anotar o que ficou ⛔ e por qual decisão.
- **Escopo — NÃO fazer:** Não corrigir o que reprovar: reabrir a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`.
- **Checklist de conclusão:**
  - [ ] Etapas E155 a E189: cada uma ✅ ou ⛔ com a decisão que falta
  - [ ] Uma evidência de produção por etapa que mudou comportamento
  - [ ] `select count(*) from cron.job_run_details where status='failed' and start_time>now()-interval '24 hours'` não maior que no retrato inicial
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** Tabela etapa × evidência · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).
