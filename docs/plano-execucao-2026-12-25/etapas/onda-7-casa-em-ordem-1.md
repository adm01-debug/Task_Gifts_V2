# Onda 7: Deixar a casa em ordem (E155 a E163)

Objetivo: Limpeza, testes e documentos que evitam retrabalho. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

Linha cheia = depende de; linha tracejada = espera a decisão do dono.

```mermaid
graph LR
  E119 --> E175
  E151 --> E178
  E135 --> E185
  E136 --> E185
  E137 --> E185
  E138 --> E185
  E139 --> E185
  E140 --> E185
  E141 --> E185
  E142 --> E185
  E145 --> E185
  E157 --> E185
  E183 --> E185
  E184 --> E185
  E101 --> E187
  E078 --> E189
  D24{{D24}} -.-> E187
  D30{{D30}} -.-> E188
  D18{{D18}} -.-> E189
  resto[todas as etapas da onda] --> E190
```

### E155 — Conferir as bibliotecas atrasadas desde a PR fechada e atualizar em lote

- **Rastreio:** G005 (garimpo/INVENTARIO.md:36)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E156–E159
- **Objetivo de negócio:** Correções de segurança e de falhas das bibliotecas em dia.
- **Tipo:** config · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A #1190 (15 atualizações) foi fechada; o inventário citou 7 pacotes atrás. package.json hoje: vite ^8.4.4, storybook ^11.0.7. dependabot.yml roda às segundas.
- **Escopo — fazer:**
  1. Rodar bun outdated e bun audit.
  2. Atualizar minor e patch num lote só.
  3. Deixar versão maior fora e registrar o motivo.
- **Escopo — NÃO fazer:** Não subir typescript, tailwindcss nem @hookform/resolvers de versão maior.
- **Arquivos/objetos esperados:** `package.json`, `bun.lock`.
- **Checklist de conclusão:**
  - [ ] bun audit sem high nem critical
  - [ ] bun outdated sem minor/patch pendente nos 7 pacotes do item G005
  - [ ] bun run build e bun run test:ci com código 0
  - [ ] CI verde e PR mergeada na `main`, ou ajuste no painel lido de volta com data
  - [ ] Deploy confirmado (id) e comportamento conferido em produção
  - [ ] Inventário atualizado: G005 → resolvido (E155)
- **Evidência a anexar:** Saída do bun outdated antes e depois · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E156 — Limpar sobras de telas e conversões "as any" de RPC

- **Rastreio:** E02-L350, E02-L359, OBS-E01-07, OBS-E01-08, OBS-E01-09, OBS-E02-17, OBS-E02-18, OBS-E02-25
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E155, E159, E162, E164
- **Objetivo de negócio:** Contratos de banco voltam a ser checados pelo TypeScript.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** as any: SecurityDigests.tsx:61, ErrorBudget.tsx:146, ReliabilitySLO.tsx:52 e :64. Sobras: shop-admin/index.ts, reexports em rbac/index.ts:11-12, __isScrolled (ManagerDashboard.tsx:63, Profile.tsx:106, Shop.tsx:150), _SEVERITY_COLORS (TelemetryCharts.tsx:23), actionLabels (AuditTable.tsx:19), 3 imports, e o desvio issueCertification (trailsService.ts:351; #1210).
- **Escopo — fazer:**
  1. Declarar acknowledge_security_digest em types.ts e tirar as 4 conversões.
  2. Remover as sobras e os imports mortos de PersonalStats, SocialFeed e TrailDetail.
  3. AuditTable importa actionLabels de AuditFilters.
  4. PenaltyRulesManager: usar isLoading num Skeleton.
  5. Tirar de trailsService o bloco "Auto-issue certification".
- **Escopo — NÃO fazer:** Não regenerar types.ts inteiro (é mantido à mão).
- **Arquivos/objetos esperados:** `src/integrations/supabase/types.ts`, `src/pages/` (as 8 telas citadas), `src/components/audit/AuditTable.tsx`, `src/components/admin/PenaltyRulesManager.tsx`, `src/services/trailsService.ts`.
- **Checklist de conclusão:**
  - [ ] rg "supabase.rpc as any" src/pages = 0
  - [ ] rg "__isScrolled|_SEVERITY_COLORS" src = 0
  - [ ] rg "issueCertification" src/services/trailsService.ts = 0
  - [ ] test ! -f src/components/shop-admin/index.ts
  - [ ] bun run typecheck termina com código 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: os 8 IDs do rastreio → resolvido (E156)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E157 — Passar potenciais e preparação do 1:1 para o cache do app

- **Rastreio:** E03-L132, E03-L152, OBS-E03-16, OBS-E03-17, OBS-E03-18
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E155, E158–E160
- **Objetivo de negócio:** Painéis pesados do gestor abrem na hora na segunda visita.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** HighPotentialsPanel.tsx:40 e Checkins.tsx:47 usam variantes manuais com useState; as versões react-query (useHighPotentials.ts:5, useOneOnOnePreparation.ts:5) estão sem uso. A sucessão já fez a mesma troca.
- **Escopo — fazer:**
  1. Trocar os dois consumidores pela versão react-query, mantendo o disparo por clique (enabled após a primeira ação).
  2. Mostrar erro com "Tentar de novo".
  3. Remover useHighPotentialsManual, useOneOnOnePreparationManual e useTopHighPotentials.
- **Escopo — NÃO fazer:** Não mudar o cálculo do service.
- **Arquivos/objetos esperados:** `src/hooks/useHighPotentials.ts`, `src/hooks/useOneOnOnePreparation.ts`, `src/components/manager/HighPotentialsPanel.tsx`, `src/pages/Checkins.tsx`.
- **Checklist de conclusão:**
  - [ ] `rg -n "useHighPotentialsManual|useOneOnOnePreparationManual|useTopHighPotentials" src` vazio
  - [ ] Teste vitest: segunda montagem não chama o service de novo
  - [ ] Em produção, sair e voltar ao painel mostra o resultado sem recarregar
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L132, E03-L152, OBS-E03-16, OBS-E03-17, OBS-E03-18 → resolvido (E157)
- **Evidência a anexar:** Saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E158 — Deixar uma só conta de permissão no front

- **Rastreio:** E03-L160 (estado/03:160), OBS-E03-55 (estado/03:427)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E155, E157, E159, E160
- **Objetivo de negócio:** O que a pessoa pode fazer sai de uma única fonte.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** usePermissions.ts:28-32 busca permissões em useEffect e expõe hasPermission, hasAnyPermission e hasAllPermissions (:62-76); PermissionsAdmin, DemographicAttributesAdmin, PermissionsManager e RolePermissionsManager não os usam. useRBAC é a fonte viva.
- **Escopo — fazer:**
  1. Remover userPermissions, o useEffect e os 3 has* de usePermissions.
  2. Trocar o ehAdmin de DemographicAttributesAdmin.tsx:17-18 por useRBAC().isAdmin.
  3. Remover getUserPermissions e checkUserPermission de permissionsService se ficarem sem uso.
- **Escopo — NÃO fazer:** Não mudar a escrita de permissões nem RLS.
- **Arquivos/objetos esperados:** `src/hooks/usePermissions.ts`, `src/pages/DemographicAttributesAdmin.tsx`, `src/services/permissionsService.ts`.
- **Checklist de conclusão:**
  - [ ] `rg -n "userPermissions|hasAnyPermission" src/hooks/usePermissions.ts` vazio
  - [ ] `npm test` com código 0
  - [ ] Em produção, admin abre /admin/atributos-demograficos e conta comum continua barrada
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L160, OBS-E03-55 → resolvido (E158)
- **Evidência a anexar:** Saída dos comandos e 2 capturas · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E159 — Conferir as cópias de regra de prêmio contra a função do banco

- **Rastreio:** OBS-SV-04 (estado/03:1782)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E155–E158
- **Objetivo de negócio:** O prêmio mostrado antes de jogar é o mesmo que é pago.
- **Tipo:** código-backend · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Espelhos usados em tela: predictionMarket, dailyWager, memoryGame, sequenceGame, lightningQuizScoring, campaignTeamSplit e tradingCards. Os testes comparam a cópia com ela mesma. scripts/db-tests já sobe Postgres descartável (rodar.sh).
- **Escopo — fazer:**
  1. Para cada módulo, montar 5 casos em JSON com entrada e prêmio esperado.
  2. Teste vitest roda os casos na cópia.
  3. Script SQL roda os mesmos casos nas funções settle_prediction_market, finish_memory_session, submit_sequence_attempt, finish_lightning_round e award_campaign_team_split.
  4. Divergência vira item com arquivo:linha; não corrigir aqui.
- **Escopo — NÃO fazer:** Não mudar prêmio nem função do banco; não mexer em workflow.
- **Arquivos/objetos esperados:** `scripts/db-tests/espelhos-de-premio.sql` (novo), `src/test/espelhosDePremio.test.ts` (novo), `src/test/fixtures/espelhos.json` (novo).
- **Checklist de conclusão:**
  - [ ] `npx vitest run src/test/espelhosDePremio.test.ts` com código 0
  - [ ] rodar.sh com o script novo imprime 0 divergência ou a lista delas
  - [ ] 35 casos no JSON (5 por módulo)
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-SV-04 → resolvido (E159)
- **Evidência a anexar:** Tabela módulo, casos, divergências na PR · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E160 — Usar um único ícone de editar em todo o app

- **Rastreio:** U200-A5 (planos/PLANO-200-ETAPAS-UX-NAVEGACAO.md:6584)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E157, E158, E161, E162
- **Objetivo de negócio:** A mesma ação tem o mesmo desenho em toda tela.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Editar aparece como Pencil 18 vezes e Edit/Edit2/Edit3 12 vezes, em AnnouncementPublisher, LeaguesManager, IpWhitelistManager, GoalsManager, FeedbackCycleManager, PositionsManager, PenaltyRulesManager, QuestCard, PasskeysPanel, QuizAdmin e Profile.
- **Escopo — fazer:**
  1. Trocar os 12 usos por Pencil, mantendo tamanho e aria-label.
  2. Corrigir os imports.
- **Escopo — NÃO fazer:** Não mudar excluir, voltar nem fechar, que já são únicos.
- **Arquivos/objetos esperados:** `src/components/admin/*.tsx` (⚠️ confirmar), `src/components/manager/QuestCard.tsx`, `src/components/security/PasskeysPanel.tsx`, `src/pages/QuizAdmin.tsx`, `src/pages/Profile.tsx`.
- **Checklist de conclusão:**
  - [ ] grep -rhoE "<(Edit|Edit2|Edit3|SquarePen)\b" src --include=*.tsx | wc -l retorna 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: U200-A5 → resolvido (E160)
- **Evidência a anexar:** Saída do grep · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E161 — Zerar a guarda de texto e ligar no CI as guardas de texto e de botão

- **Rastreio:** OBS-E09-04 (estado/09:562)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E160, E162, E164, E165
- **Objetivo de negócio:** Texto técnico e botão mudo não voltam.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** package.json:19-20 tem lint:a11y e lint:copy, mas nenhum workflow os chama. Rodados em 31/12: lint:a11y com 0 e lint:copy com 17 (WebhookSubscriptionNew.tsx:169-304, FlowFunnelCard.tsx:80, PesosDeTarefa.tsx:211,215, ChavesIndicadores360.tsx:98, Auth.tsx:222,233, OneOnOnePreparationPanel.tsx:129 e outros).
- **Escopo — fazer:**
  1. Corrigir as 17 ocorrências; nome próprio (WhatsApp, Zapp, OKRs, Promo 360, Promo_Gifts_V4), frase após ponto final e domínio de exemplo entram nas exceções do script.
  2. Acrescentar os 2 comandos ao job quality do ci.yml, depois do check-font-scale.
- **Escopo — NÃO fazer:** Não afrouxar a regra geral; não mexer em outros passos do CI.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`, `scripts/ci/check-copy.mjs`, `src/pages/WebhookSubscriptionNew.tsx`, `src/components/analytics/FlowFunnelCard.tsx`, `src/pages/PesosDeTarefa.tsx`, `src/pages/ChavesIndicadores360.tsx`, `src/components/checkins/OneOnOnePreparationPanel.tsx`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] bun run lint:copy sai com 0
  - [ ] bun run lint:a11y sai com 0
  - [ ] O log do job quality da PR mostra os dois passos executados
  - [ ] CI verde e PR mergeada na `main`
  - [ ] Inventário atualizado: OBS-E09-04 → resolvido (E161)
- **Evidência a anexar:** Link da execução do CI · **Rollback:** Retirar os 2 passos do ci.yml · **Se travar:** registrar o erro aqui e parar (regra 11).

### E162 — Medir no navegador o zoom de 400% e a área de toque

- **Rastreio:** OBS-E09-16 (estado/09:670)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E156, E160, E161, E163
- **Objetivo de negócio:** Saber se quem amplia a tela consegue usar o app.
- **Tipo:** verificação · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A errata 09 (linhas 656-670) registra as etapas 140 e 141 conferidas só pelo código. larguras.spec.ts mede estouro horizontal em 375, 1366 e 1920 px; nada mede zoom de 400% nem área de toque.
- **Escopo — fazer:**
  1. Criar spec para /, /loja, /ponto, /trails e /profile com a conta de teste do CI.
  2. Viewport 320x256 (1280 a 400%): altura do cabeçalho fixo e campo focado por Tab visível abaixo dele.
  3. Pixel 7: botões e links visíveis com alvo de 44 px (contando ::before/::after) ou espaçamento equivalente.
  4. Registrar as falhas por tela na PR.
- **Escopo — NÃO fazer:** Não corrigir as telas aqui; não gravar senha em trace.
- **Arquivos/objetos esperados:** `tests/e2e/zoomEToque.spec.ts` (novo), `tests/e2e/_apoio/sessao.ts`.
- **Checklist de conclusão:**
  - [ ] O spec imprime 1 linha por tela com altura do cabeçalho e número de alvos menores que 44 px
  - [ ] Em 320x256, cabeçalho fixo com 64 px ou menos em todas; exceção listada na PR
  - [ ] Resultado registrado no plano e decisão de fluxo: provou, fecha; não provou, item novo com a causa
  - [ ] Inventário atualizado: OBS-E09-16 → resolvido (E162)
- **Evidência a anexar:** Tabela de medidas na PR · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E163 — Deixar o retorno do login só com a biblioteca do Supabase

- **Rastreio:** F190-A27 (planos/PLANO-190-ETAPAS-FRONTEND.md:7293)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E162, E164–E166
- **Objetivo de negócio:** Sem aviso falso de erro ao entrar por link.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Auth.tsx:62-80 lê access_token do endereço e chama setSession; client.ts:11-17 não desliga detectSessionInUrl, que é ligado por padrão e já faz o mesmo. Os dois disputam o mesmo token.
- **Escopo — fazer:**
  1. Remover handleAuthCallback do efeito, mantendo checkIpAccess.
  2. Se o endereço trouxer error_description, mostrar a mensagem mapeada por mapAuthError.
  3. Teste: com token no hash, setSession não é chamado.
- **Escopo — NÃO fazer:** Não mexer em 2FA nem em ResetPassword.
- **Arquivos/objetos esperados:** `src/pages/Auth.tsx`, `src/pages/__tests__/Auth.test.tsx`.
- **Checklist de conclusão:**
  - [ ] rg "setSession" src/pages/Auth.tsx retorna 0
  - [ ] Teste do hash passa
  - [ ] Em produção, um link de acesso por e-mail de uma conta de teste entra sem aviso de erro
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A27 → resolvido (E163)
- **Evidência a anexar:** Saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).
