# Onda 7: Deixar a casa em ordem (E164 a E173)

Objetivo: Limpeza, testes e documentos que evitam retrabalho. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

### E164 — Pôr a página sem internet nas cores da marca

- **Rastreio:** F190-A44 (planos/PLANO-190-ETAPAS-FRONTEND.md:7310)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E156, E161, E163, E165
- **Objetivo de negócio:** Sem conexão o app continua parecendo Task Gifts.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** public/offline.html:15,40,55 usa fundo azul-escuro (#1a1a2e/#16213e) e degradê roxo (#a855f7/#6366f1); index.html:32 e vite.config.ts:82 usam #e07400.
- **Escopo — fazer:**
  1. Trocar o fundo por #0f172a e o degradê do título e do botão por tons do laranja da marca, com contraste de 4,5:1 no texto do botão.
  2. Estender manifestPwa.test.ts para conferir a cor em offline.html.
- **Escopo — NÃO fazer:** Não carregar CSS ou fonte externa nessa página.
- **Arquivos/objetos esperados:** `public/offline.html`, `src/test/manifestPwa.test.ts`.
- **Checklist de conclusão:**
  - [ ] grep -c "a855f7\|6366f1" public/offline.html retorna 0
  - [ ] bunx vitest run src/test/manifestPwa.test.ts verde
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A44 → resolvido (E164)
- **Evidência a anexar:** Saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E165 — Tornar o smoke e o tempo limite dos testes honestos

- **Rastreio:** E07-L263, F190-A55, F190-A56, F190-A58
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E161, E163, E164, E166
- **Objetivo de negócio:** Defeito real aparece como teste vermelho.
- **Tipo:** ci · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** smoke.spec.ts:21 descarta erros com Sentry, manifest, analytics e sw.js. vitest.config.ts:32-33 dá 60 s por teste e 30 s por hook. dependabot.yml:10-13 tem comentários com acento corrompido.
- **Escopo — fazer:**
  1. Smoke: deixar no descarte só favicon e as falhas de rede do CI (ERR_NAME_NOT_RESOLVED e envio à Edge Function, #1197); exigir manifest com 200, name e ícones de 192 e 512.
  2. vitest: testTimeout 15000 e hookTimeout 10000; dar tempo próprio aos testes que passarem disso no CI.
  3. Regravar os 4 comentários do dependabot.yml em UTF-8.
- **Escopo — NÃO fazer:** Não mudar pool vmThreads (justificado no arquivo) nem regras do dependabot.
- **Arquivos/objetos esperados:** `tests/e2e/smoke.spec.ts`, `vitest.config.ts`, `.github/dependabot.yml`.
- **Checklist de conclusão:**
  - [ ] rg "Sentry|manifest|analytics" tests/e2e/smoke.spec.ts não aparece no filtro
  - [ ] rg "testTimeout: 15000" vitest.config.ts retorna 1
  - [ ] grep -c "Ã" .github/dependabot.yml retorna 0
  - [ ] bun run test:ci sai com 0
  - [ ] CI verde e PR mergeada na `main`
  - [ ] Inventário atualizado: E07-L263, F190-A55, F190-A56, F190-A58 → resolvido (E165)
- **Evidência a anexar:** Tempo total do test:ci antes e depois · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E166 — Testar o push de verdade e o desfazer da equipe

- **Rastreio:** E07-L238, E07-L242, F190-A15, OBS-E09-12
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E163, E165, E167, E168
- **Objetivo de negócio:** Quebra no aviso push ou no desfazer é pega antes do usuário.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** pushFlow.simulation.test.ts:18-94 copia as regras do pushSubscriptionService e testa a cópia. CampaignTeamsPanel.tsx:368-371 oferece desfazer ao remover membro e não tem teste.
- **Escopo — fazer:**
  1. Exportar de pushSubscriptionService as funções puras (host de preview, suporte, motivo da falha) e importar no teste; apagar as cópias.
  2. Criar teste do desfazer: remover membro, clicar em Desfazer e conferir setMembers com a equipe original.
- **Escopo — NÃO fazer:** Não mudar o comportamento do push.
- **Arquivos/objetos esperados:** `src/test/pushFlow.simulation.test.ts`, `src/services/pushSubscriptionService.ts`, `src/test/desfazerMembroDaEquipe.test.tsx` (novo).
- **Checklist de conclusão:**
  - [ ] rg "@/services/pushSubscriptionService" src/test/pushFlow.simulation.test.ts retorna 1 ou mais
  - [ ] rg "^function " src/test/pushFlow.simulation.test.ts não lista isPreviewHost nem isSupported
  - [ ] Os 2 testes passam
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E07-L238, E07-L242, F190-A15, OBS-E09-12 → resolvido (E166)
- **Evidência a anexar:** Saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E167 — Trocar a fila de respostas por um banco simulado por tabela nos testes legados

- **Rastreio:** F190-A16 (planos/PLANO-190-ETAPAS-FRONTEND.md:7282)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E166, E168–E170
- **Objetivo de negócio:** Teste mede comportamento, não ordem de chamada.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** mockResolvedValueOnce em src/test/unit-legado: kudos 3, trails 2, checkins 2, achievements 2, leagues, combo, weeklyChallenge e onboarding 1. src/test/stubs só tem pwaRegister.ts.
- **Escopo — fazer:**
  1. Criar src/test/stubs/supabasePorTabela.ts: recebe { tabela: linhas, rpc: resposta } e devolve from()/rpc() encadeáveis.
  2. Migrar os 8 arquivos.
- **Escopo — NÃO fazer:** Não mudar o código de produção; webauthn e luckyWheel ficam como estão.
- **Arquivos/objetos esperados:** `src/test/stubs/supabasePorTabela.ts` (novo), `src/test/unit-legado/` (8 arquivos).
- **Checklist de conclusão:**
  - [ ] rg "mockResolvedValueOnce" src/test/unit-legado retorna 0
  - [ ] bunx vitest run src/test/unit-legado sai com 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A16 → resolvido (E167)
- **Evidência a anexar:** Saída do vitest · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E168 — Tirar a criação de perfil e 4 consultas extras de sessão do navegador

- **Rastreio:** F190-A51 (planos/PLANO-190-ETAPAS-FRONTEND.md:7317), F190-A71 (planos/PLANO-190-ETAPAS-FRONTEND.md:7337)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E166, E167, E170, E171
- **Objetivo de negócio:** Menos idas ao servidor e perfil só pelo fluxo oficial.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** leaguesService.ts:86-113 faz upsert em profiles antes de entrar na liga; produção tem 0 usuários sem perfil. auth.getUser() (ida ao servidor) em actionPlansService.ts:240,274 e zappMensagensService.ts:186,199; existe usuarioDaSessao() em authSessao.ts.
- **Escopo — fazer:**
  1. Remover ensureProfile e, se a chave estrangeira falhar, lançar "Seu cadastro ainda não está pronto. Fale com o RH.".
  2. Trocar as 4 chamadas por usuarioDaSessao().
  3. Ajustar leaguesService.test.ts.
- **Escopo — NÃO fazer:** Não tocar em passwordResetService (checagem sensível, por decisão).
- **Arquivos/objetos esperados:** `src/services/leaguesService.ts`, `src/services/actionPlansService.ts`, `src/services/zappMensagensService.ts`, `src/test/leaguesService.test.ts`.
- **Checklist de conclusão:**
  - [ ] rg "ensureProfile" src retorna 0
  - [ ] rg -l "auth\.getUser\(" src/services lista só passwordResetService.ts (e comentário em profilesService.ts)
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A51, F190-A71 → resolvido (E168)
- **Evidência a anexar:** Saída do rg e dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E169 — Barrar variável e import sem uso

- **Rastreio:** E07-L236 (estado/07:236), F190-A17 (planos/PLANO-190-ETAPAS-FRONTEND.md:7283)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E167, E174–E176
- **Objetivo de negócio:** Código morto para de se acumular.
- **Tipo:** config · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** tsconfig.app.json tem noUnusedLocals e noUnusedParameters em false; eslint.config.js:54 desliga no-unused-vars. O plano mediu 468 erros; número de hoje não medido. O repo já usa baseline em eslint-suppressions.json.
- **Escopo — fazer:**
  1. Ligar @typescript-eslint/no-unused-vars como error, com prefixo _ liberado.
  2. Gerar a baseline com bunx eslint . --suppress-rule.
  3. Limpar src/services, src/lib e src/hooks até 0 suprimidos nessas pastas.
- **Escopo — NÃO fazer:** Não ligar as opções do tsconfig (duplicaria a regra); não apagar função exportada.
- **Arquivos/objetos esperados:** `eslint.config.js`, `eslint-suppressions.json`, `src/services/`, `src/lib/`, `src/hooks/`.
- **Checklist de conclusão:**
  - [ ] bun run lint sai com 0
  - [ ] Import sem uso acrescentado num arquivo faz bunx eslint falhar
  - [ ] grep "no-unused-vars" em eslint-suppressions.json não lista src/services, src/lib nem src/hooks
  - [ ] CI verde e PR mergeada na `main`, ou ajuste no painel lido de volta com data
  - [ ] Deploy confirmado (id) e comportamento conferido em produção
  - [ ] Inventário atualizado: E07-L236, F190-A17 → resolvido (E169)
- **Evidência a anexar:** Contagem inicial e final da baseline · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E170 — Juntar em lote as consultas da lista de pesquisas eNPS

- **Rastreio:** OBS-F190-128 (planos/PLANO-190-ETAPAS-FRONTEND.md:5039)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E167, E168, E171, E172
- **Objetivo de negócio:** Telas não ficam mais lentas a cada pesquisa.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** enpsService.ts:84-99 faz 1 contagem e 1 RPC por pesquisa. O preparo do 1:1 já busca os nomes em lote. Produção: 0 pesquisas eNPS.
- **Escopo — fazer:**
  1. getSurveys: buscar enps_responses (survey_id, score) com .in() e calcular contagem e nota com a mesma regra de calculate_enps_score.
  2. Teste contando chamadas.
- **Escopo — NÃO fazer:** Não mudar a fórmula do eNPS; conferir que a política deixa o gestor ler as respostas, senão manter a RPC.
- **Arquivos/objetos esperados:** `src/services/enpsService.ts`, `src/test/enpsService.test.ts`.
- **Checklist de conclusão:**
  - [ ] Teste: 10 pesquisas geram no máximo 2 consultas
  - [ ] Teste: contagem e nota iguais às de calculate_enps_score para 9, 7 e 3
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-F190-128 → resolvido (E170)
- **Evidência a anexar:** Saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E171 — Exigir checagem de item inexistente nos serviços de dinheiro

- **Rastreio:** F190-A76 (planos/PLANO-190-ETAPAS-FRONTEND.md:7342)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E168, E170, E172, E173
- **Objetivo de negócio:** Saldo e prêmio nunca viram "undefined".
- **Tipo:** config · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** noUncheckedIndexedAccess não está em nenhum tsconfig; o plano mediu 1.105 erros no projeto todo. Dinheiro passa por shopService, powerUpService, luckyWheelService, comboService, missionsService, purchaseGovernanceService e lib/levels.
- **Escopo — fazer:**
  1. Criar tsconfig.dinheiro.json que estende o app, liga a opção e inclui só esses arquivos.
  2. Corrigir os erros com guarda explícita, sem "!".
  3. Acrescentar ao script typecheck.
  4. Registrar o próximo grupo no próprio arquivo.
- **Escopo — NÃO fazer:** Não ligar no tsconfig.app.json.
- **Arquivos/objetos esperados:** `tsconfig.dinheiro.json` (novo), `package.json`, `src/services/shopService.ts`, `src/services/luckyWheelService.ts`, `src/services/missionsService.ts`.
- **Checklist de conclusão:**
  - [ ] bunx tsc --noEmit -p tsconfig.dinheiro.json sai com 0
  - [ ] package.json: typecheck contém tsconfig.dinheiro.json
  - [ ] CI verde e PR mergeada na `main`, ou ajuste no painel lido de volta com data
  - [ ] Deploy confirmado (id) e comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A76 → resolvido (E171)
- **Evidência a anexar:** Número de erros corrigidos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E172 — Dividir o relatório executivo e a tela de PDI em partes

- **Rastreio:** F190-A70 (planos/PLANO-190-ETAPAS-FRONTEND.md:7336)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E170, E171, E173, E174
- **Objetivo de negócio:** Ajuste nessas telas custa menos e arrisca menos.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** ExecutiveMonthlyReport.tsx:56-657 é um componente de 602 linhas com 5 chamadas diretas ao banco; Pdi.tsx:62-515 tem 454.
- **Escopo — fazer:**
  1. Relatório: extrair consultas e mutações para useRelatorioExecutivo e seções de indicadores, histórico e incidentes.
  2. PDI: extrair abas de modelos, mentores e acompanhamento.
  3. Teste de renderização de cada tela antes de mover, mantido verde depois.
- **Escopo — NÃO fazer:** Não mudar texto, layout nem consulta.
- **Arquivos/objetos esperados:** `src/pages/ExecutiveMonthlyReport.tsx`, `src/pages/Pdi.tsx`, `src/hooks/useRelatorioExecutivo.ts` (novo), `src/components/executive/` (novos), `src/components/pdi/` (⚠️ confirmar).
- **Checklist de conclusão:**
  - [ ] awk: nenhum componente dos 2 arquivos passa de 250 linhas
  - [ ] Os testes de renderização passam antes e depois sem alteração
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A70 → resolvido (E172)
- **Evidência a anexar:** Contagem de linhas antes e depois · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E173 — Levar para serviços as consultas de papéis, preferências e gráficos

- **Rastreio:** F190-A75 (planos/PLANO-190-ETAPAS-FRONTEND.md:7341)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E171, E172, E174, E175
- **Objetivo de negócio:** A mesma regra deixa de existir em duas telas.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** 85 .from() fora de services. Nesta etapa, 38: useAdminUsers.ts (15), useRBAC.ts (3) e PermissionsAdmin.tsx (1), de papéis; PushNotificationGlobalToggle (3), InAppNotificationToggle (2), NotificationQuietHoursCard (3) e useTypePreferences (3), de preferências; WeeklyPerformanceComparison (6) e ActivityHeatmap (2).
- **Escopo — fazer:**
  1. Papéis: mover para rbacService.
  2. Preferências: criar notificationPreferencesService com ler e gravar únicos para os 4.
  3. Gráficos: mover para services com o mesmo retorno.
  4. Fazer 1 commit por grupo, com os testes existentes verdes.
- **Escopo — NÃO fazer:** Não mudar permissão nem resultado; telas de confiabilidade ficam para outra rodada.
- **Arquivos/objetos esperados:** `src/hooks/useAdminUsers.ts`, `src/hooks/useRBAC.ts`, `src/services/rbacService.ts`, `src/services/notificationPreferencesService.ts` (novo), `src/components/WeeklyPerformanceComparison.tsx`, `src/components/ActivityHeatmap.tsx`.
- **Checklist de conclusão:**
  - [ ] rg "\.from\(" nesses 9 arquivos retorna 0
  - [ ] rg total em pages/components/hooks cai de 85 para 50 ou menos
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A75 → resolvido (E173)
- **Evidência a anexar:** Contagem antes e depois · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).
