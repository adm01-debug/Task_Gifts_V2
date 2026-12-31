# Onda 7: Deixar a casa em ordem (E174 a E181)

Objetivo: Limpeza, testes e documentos que evitam retrabalho. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

### E174 — Tirar a exceção de script embutido da proteção das páginas

- **Rastreio:** E07-L245 (estado/07:245), OBS-BK-03 (vercel.json:86)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E169, E172, E173, E175
- **Objetivo de negócio:** Página só executa código do próprio app.
- **Tipo:** config · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A CSP do vercel.json libera script embutido por causa de 1 trecho: index.html:15-17 (history.scrollRestoration). O JSON-LD (index.html:77) é dado e não precisa da exceção.
- **Escopo — fazer:**
  1. Mover o trecho para public/rolagem.js, carregado por <script src> no mesmo ponto.
  2. Retirar unsafe-inline só de script-src.
  3. Teste: index.html sem script embutido executável.
  4. Conferir no preview login, loja e trilha com YouTube.
- **Escopo — NÃO fazer:** Não mexer em style-src nem nas outras diretivas.
- **Arquivos/objetos esperados:** `index.html`, `public/rolagem.js` (novo), `vercel.json`, `src/test/cspSemScriptEmbutido.test.ts` (novo).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Teste novo verde
  - [ ] curl -sI da página publicada: script-src sem a exceção
  - [ ] Playwright no preview em /auth e /loja: 0 mensagens "Content Security Policy" no console
  - [ ] CI verde e PR mergeada na `main`, ou ajuste no painel lido de volta com data
  - [ ] Deploy confirmado (id) e comportamento conferido em produção
  - [ ] Inventário atualizado: E07-L245, OBS-BK-03 → resolvido (E174)
- **Evidência a anexar:** Cabeçalho antes e depois · **Rollback:** Reverter a PR e publicar · **Se travar:** registrar o erro aqui e parar (regra 11).

### E175 — Fazer as simulações testarem a regra real do banco

- **Rastreio:** OBS-E07-01 (estado/07:298-308)
- **Onda / ordem:** onda 7 · depois de E119 · paralelizável com E169, E173, E174, E176
- **Objetivo de negócio:** Regra quebrada no banco passa a derrubar o CI.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** bingoRpc.simulation.test.ts:16 importa só vitest; certificates.simulation.test.ts:8 reproduz o gerador do banco; engagementDiagnostics, continuousEngagement e telemetry.test.tsx copiam o núcleo. scripts/db-tests já prova o certificado em banco descartável, mas não o bingo.
- **Escopo — fazer:**
  1. Para o bingo, escrever prova em scripts/db-tests que chama as funções SQL reais.
  2. Apagar a simulação do bingo e os casos de fakeCode do certificado (:17-27) depois de as provas passarem.
  3. Em telemetry, importar as funções exportadas de AdminTelemetria no lugar das cópias.
  4. Nas duas de engajamento, manter só os casos que importam o serviço.
- **Escopo — NÃO fazer:** Não reduzir cobertura abaixo do piso de vitest.config.ts:69-72; não conectar em produção.
- **Arquivos/objetos esperados:** `scripts/db-tests/bingo.sql` (novo), `src/test/bingoRpc.simulation.test.ts`, `src/test/certificates.simulation.test.ts`, `src/test/telemetry.test.tsx`.
- **Checklist de conclusão:**
  - [ ] Alterar de propósito a regra de bingo no SQL faz o teste novo falhar
  - [ ] bun run test:ci verde com o piso de cobertura mantido
  - [ ] Cada arquivo *.simulation.test.ts restante importa de "@/"
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E07-01 → resolvido (E175)
- **Evidência a anexar:** Saída do teste falhando e depois passando · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E176 — Conferir workflows e Storybook no CI quando eles mudarem

- **Rastreio:** E07-L42 (estado/07:42), OBS-E07-02 (estado/07:220-221)
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E169, E175, E178, E179
- **Objetivo de negócio:** Erro de digitação num workflow não derruba mais o CI inteiro; catálogo de componentes não quebra em silêncio.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Entre julho e agosto, 372 runs morreram por YAML inválido sem ninguém notar. Hoje rg "actionlint|yamllint" em .github, .husky e scripts devolve 0. Há 8 workflows. O required check da main é só quality. package.json:28-29 tem storybook e build-storybook; nenhum workflow os chama. docs/agentes/mapa-repo.md:32 ainda diz que os scripts não existem.
- **Escopo — fazer:**
  1. Criar um passo de actionlint, versão fixada por SHA, em workflow filtrado por .github/workflows/**.
  2. Corrigir os avisos dos 8 arquivos ou ignorar com motivo escrito.
  3. Citar a checagem em docs/agentes/github-ci.md.
  4. Criar workflow filtrado por .storybook/**, src/stories/** e src/components/ui/** que roda bun run build-storybook.
  5. Limitar a 10 minutos e usar permissions contents: read.
  6. Corrigir mapa-repo.md:32.
- **Escopo — NÃO fazer:** Não mudar a lógica dos workflows nem o required check; não publicar o Storybook; não tornar o job obrigatório na main.
- **Arquivos/objetos esperados:** `.github/workflows/` (arquivo novo), `docs/agentes/github-ci.md`, `.github/workflows/storybook.yml` (novo), `docs/agentes/mapa-repo.md`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Ramo com indentação quebrada de propósito falha no actionlint
  - [ ] Os 8 workflows atuais passam
  - [ ] PR que não toca .github/workflows não dispara o job
  - [ ] PR que toca src/stories dispara o job e termina success
  - [ ] PR só de docs não dispara
  - [ ] Import quebrado de propósito num ramo faz o job falhar
  - [ ] CI verde e PR mergeada na `main`
  - [ ] Inventário atualizado: E07-L42, OBS-E07-02 → resolvido (E176)
- **Evidência a anexar:** Links dos dois runs · **Rollback:** Apagar o workflow novo · **Se travar:** registrar o erro aqui e parar (regra 11).

### E177 — Pôr em dia os guias de funções, CI, mapa do repositório e publicação

- **Rastreio:** AG-01, AG-02, AG-03, AG-05, AG-08, CAN-02
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E178, E180–E182
- **Objetivo de negócio:** Agente encontra a função certa na primeira leitura; agente publica pelo caminho automático certo.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** edge-functions.md:45 fala em 16 funções; há 26 pastas e 12 com verify_jwt=false. regras-dominio.md:16 cita função apagada; a cópia do canal é tratada como oficial em _ordem.md:769. github-ci.md:59-66 diz 2 workflows (há 8) e sem publicação; mapa-repo.md:32-37 diz sem storybook e projeto divergente; vercel-deploy.md:19-21 manda publicar função à mão.
- **Escopo — fazer:**
  1. Listar as 26 funções por área, chamador e forma de acesso.
  2. Trocar a parte da lista de publicadas pela geração no build.
  3. Tirar as citações da função apagada.
  4. Dizer que o canal de mensagens é zapp-mensagens com o Zapp.
  5. Refazer a tabela de workflows com gatilho e efeito.
  6. Corrigir contagens e as linhas de storybook e config.toml no mapa.
  7. Descrever deploy-edge-functions.yml e db-migrate.yml como caminho oficial.
  8. Marcar o problema 1 do Vercel como resolvido pela guarda do build.
- **Escopo — NÃO fazer:** Não descrever segredo nem como contornar acesso; não mudar workflow nem configuração.
- **Arquivos/objetos esperados:** `docs/agentes/edge-functions.md`, `docs/agentes/regras-dominio.md`, `docs/pendencias/_ordem.md`, `supabase/config.toml` (leitura), `docs/agentes/github-ci.md`, `docs/agentes/mapa-repo.md`, `docs/agentes/vercel-deploy.md`.
- **Checklist de conclusão:**
  - [ ] grep -c migrate-helper docs/agentes/edge-functions.md docs/agentes/regras-dominio.md = 0
  - [ ] Todos os nomes de ls supabase/functions (menos _shared) aparecem no guia
  - [ ] Os 8 nomes de ls .github/workflows aparecem em github-ci.md
  - [ ] grep -c "Hoje existem \*\*2\*\*" docs/agentes/github-ci.md = 0
  - [ ] grep -c "sem script" docs/agentes/mapa-repo.md = 0
  - [ ] CI verde e PR mergeada na `main`
  - [ ] Inventário atualizado: os 6 IDs do rastreio → resolvido (E177)
- **Evidência a anexar:** Saída dos dois comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E178 — Pôr em dia o README, os guias do banco e os inventários vencidos

- **Rastreio:** EA-16, EA-17, AG-10, AG-12
- **Onda / ordem:** onda 7 · depois de E151 · paralelizável com E176, E177, E179, E180
- **Objetivo de negócio:** Ninguém tenta reaplicar migration viva; quem chega ao projeto lê instrução que funciona.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** banco.md:101-121 lista 5 migrations como não aplicadas; contexto-autonomo.md:47-60,93,103 diz que o banco não é lido e que não há ledger. Hoje ledger 423 = 423 e retrato de 31/12. README.md:17,71,76 tem marcador por preencher e PDF ausente. Seis inventários da raiz sem aviso; INVENTARIO_FUNCIONALIDADES.md já tem o seu.
- **Escopo — fazer:**
  1. Trocar a seção de não aplicadas por como conferir pelo db-migrate mode=check.
  2. Mover as medições de novembro para um histórico no fim do arquivo.
  3. Corrigir a parte do segredo e do ledger no guia de contexto.
  4. Reescrever o README: o que é, como rodar com bun, como publicar, onde está o estado atual.
  5. Pôr no topo dos seis inventários o aviso de vencido com link para ESTADO_ATUAL.md.
- **Escopo — NÃO fazer:** Não apagar as regras de segurança do guia; não apagar nem reescrever o corpo dos inventários.
- **Arquivos/objetos esperados:** `docs/agentes/banco.md`, `docs/agentes/contexto-autonomo.md`, `README.md`, `SYSTEM_INVENTORY_AUDIT.md`, `audit_report.md`, `ENTERPRISE_AUDIT_REPORT.md`, `GAMIFICATION_AUDIT_REPORT.md`, `SYSTEM_RELIABILITY_AUDIT.md`, `AUDIT_INVENTORY_CHECKLIST.md`.
- **Checklist de conclusão:**
  - [ ] grep -c "NÃO aplicadas (02/12/2026)" docs/agentes/banco.md = 0
  - [ ] grep -c "não existe\*\* neste repositório" docs/agentes/contexto-autonomo.md = 0
  - [ ] grep -c "REPLACE_WITH\|audit_report.pdf" README.md = 0
  - [ ] grep -l "ESTADO_ATUAL.md" nos seis arquivos devolve 6
  - [ ] CI verde e PR mergeada na `main`
  - [ ] Inventário atualizado: EA-16, EA-17, AG-10, AG-12 → resolvido (E178)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E179 — Pôr em dia a fila de pendências e os documentos de prontidão

- **Rastreio:** ORD-21, RN-01, PR-11, PR-13, RESG-04, MP-09, ZAPP-06
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E176, E178, E180, E181
- **Objetivo de negócio:** Fila mostra só o que falta de verdade.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** _ordem.md não cita os itens 15 a 17; prod-readiness.md:12-14 dá incidente como aberto; MIGRATIONS-PRESAS e aviso do Zapp descrevem falta já resolvida; inventário sem 12 funções.
- **Escopo — fazer:**
  1. Abrir _ordem.md com um quadro curto só dos itens abertos.
  2. Reescrever a primeira regra de _regras-de-negocio.md.
  3. Pôr aviso de estado no topo de prod-readiness.md e MIGRATIONS-PRESAS.md.
  4. Atualizar grupos em zapp-aviso-colaboradores.md.
  5. Incluir docs 10 e 22 no índice de docs/estado e as 26 funções no inventário.
- **Escopo — NÃO fazer:** Não apagar histórico.
- **Arquivos/objetos esperados:** `docs/pendencias/_ordem.md`, `docs/pendencias/_regras-de-negocio.md`, `docs/prod-readiness.md`, `docs/auditoria-migrations/MIGRATIONS-PRESAS.md`, `docs/zapp-aviso-colaboradores.md`, `docs/estado/README.md`, `INVENTARIO_FUNCIONALIDADES.md`.
- **Checklist de conclusão:**
  - [ ] grep -c "17-combo" docs/pendencias/_ordem.md >= 1
  - [ ] grep -c "22-auditoria-de-resgate" docs/estado/README.md = 1
  - [ ] grep -c "zapp-mensagens" INVENTARIO_FUNCIONALIDADES.md >= 1
  - [ ] head -8 docs/prod-readiness.md contém "Fechado em 09/12"
  - [ ] CI verde e PR mergeada na `main`
  - [ ] Inventário atualizado: os 7 IDs do rastreio → resolvido (E179)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E180 — Remover exports e métodos sem nenhum consumidor

- **Rastreio:** E02-L69, E02-L181, E02-L186, E02-L196, OBS-E02-15, OBS-E02-16
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E177–E179, E181
- **Objetivo de negócio:** Menos código falso-vivo para o próximo agente.
- **Tipo:** código-front · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Sem uso em src (rg de hoje): useConfirm (ConfirmDialog.tsx:123), StaggeredItem/StaggeredGrid, RankingBadgeInline (:281), withSectionErrorBoundary (:85), 5 helpers JSON-LD (SEOHead.tsx:165-220), useCurrentRoute/routeConfig (GlobalBreadcrumbs), stats.standalone (TrailDependencyTree.tsx:339), checkIpWhitelisted (ipWhitelistService.ts:108).
- **Escopo — fazer:**
  1. Repetir o rg de cada nome antes de remover.
  2. Remover os itens e os reexports em navigation/index.ts.
  3. Remover o caso de teste de checkIpWhitelisted.
- **Escopo — NÃO fazer:** Não mexer em rbac/AccessControl nem em ui/ (mantidos por decisão).
- **Arquivos/objetos esperados:** `src/components/ConfirmDialog.tsx`, `src/components/StaggeredContainer.tsx`, `src/components/RankingBadge.tsx`, `src/components/SectionErrorBoundary.tsx`, `src/components/SEOHead.tsx`, `src/components/navigation/`, `src/components/TrailDependencyTree.tsx`, `src/services/ipWhitelistService.ts`.
- **Checklist de conclusão:**
  - [ ] rg "useConfirm|StaggeredGrid|StaggeredItem\b|RankingBadgeInline|withSectionErrorBoundary|createFAQSchema|useCurrentRoute|checkIpWhitelisted" src = 0
  - [ ] bun run typecheck termina com código 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY
  - [ ] Inventário atualizado: os 6 IDs do rastreio → resolvido (E180)
- **Evidência a anexar:** Saída do rg e do typecheck · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E181 — Remover componentes mobile e de segurança sem uso

- **Rastreio:** E02-L793, E02-L890, E02-L891, E02-L893, E02-L894, E02-L895, E02-L897, E02-L898, OBS-E02M-14, OBS-E02M-23
- **Onda / ordem:** onda 7 · depois de E001–E005 · paralelizável com E177, E179, E180, E182
- **Objetivo de negócio:** Menos código morto para manter (862 linhas).
- **Tipo:** código-front · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** SwipeableCard, SwipeableListItem, LazyImage, MobileSkeleton, SwipeablePage, MobileInput e HapticWrapper só aparecem no próprio arquivo, em mobile/index.ts e em MobileComponents.stories.tsx. A fonte registra cada um como superado. components/security/index.ts tem 0 importadores; ComboShockwave (effects/ComboExplosion.tsx:197) sem uso; WagerIntegrityCard.tsx:37-40 importa duas funções de lib/wagerIntegrityExport.ts e não usa (a exportação saiu das telas por ordem do dono, #1139 e #1248). Só o teste usa o CSV.
- **Escopo — fazer:**
  1. Confirmar 0 importadores com rg.
  2. Apagar os 7 arquivos e as linhas do index.ts.
  3. Tirar da story os dois demos que os usam.
  4. Confirmar 0 importadores com rg.
  5. Apagar components/security/index.ts e a função ComboShockwave.
  6. Tirar o import morto de WagerIntegrityCard.
  7. Apagar lib/wagerIntegrityExport.ts e o teste dela, se nada mais usar as outras funções do arquivo.
- **Escopo — NÃO fazer:** Não tocar em GestureHandler, PullToRefresh e MobileHidingHeader; não apagar micro-interactions, toaster, AccessControl nem lib/copy.ts (mantidos por decisão), nem o importador CSV de perguntas.
- **Arquivos/objetos esperados:** `src/components/mobile/*.tsx` (⚠️ confirmar), `src/components/mobile/index.ts`, `src/stories/mobile/MobileComponents.stories.tsx`, `src/components/security/index.ts`, `src/components/effects/ComboExplosion.tsx`, `src/components/wager/WagerIntegrityCard.tsx`, `src/lib/wagerIntegrityExport.ts`, `src/test/wagerIntegrityExport.test.ts`.
- **Checklist de conclusão:**
  - [ ] `rg -n "SwipeableCard|SwipeableListItem|LazyImage|MobileSkeleton|SwipeablePage|MobileInput|HapticWrapper" src` retorna 0
  - [ ] `bunx tsc --noEmit` e `bun run build` passam
  - [ ] `rg -n "ComboShockwave|wagerIntegrityExport" src` retorna 0
  - [ ] `test ! -f src/components/security/index.ts`
  - [ ] `bunx tsc --noEmit` e `bun run build` passam
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY
  - [ ] Inventário atualizado: os 10 IDs do rastreio → resolvido (E181)
- **Evidência a anexar:** Saída do rg e do build · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).
