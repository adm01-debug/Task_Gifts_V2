# Onda 5: Completar o que ficou pela metade (E113 a E121)

Objetivo: Funções úteis que param no meio do caminho. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

### E113 — Mostrar erro do histórico do Coach na conversa, não no serviço

- **Rastreio:** F190-A49 (planos/PLANO-190-ETAPAS-FRONTEND.md:7315)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E109, E110, E114, E115
- **Objetivo de negócio:** Falha no histórico não parece conversa vazia.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** aiCoachService.ts:25-29 e :42-46 mostram toast dentro do serviço e devolvem []/null; é o único serviço com aviso de tela. useAICoach.ts:72 preenche a conversa com o retorno.
- **Escopo — fazer:**
  1. Relançar o erro em getMessages, saveMessage e clearHistory.
  2. No useAICoach, mostrar o aviso e um "Tentar novamente" quando o histórico não carrega.
  3. Remover import de sonner do serviço.
- **Escopo — NÃO fazer:** Não mudar o streaming da resposta.
- **Arquivos/objetos esperados:** `src/services/aiCoachService.ts`, `src/hooks/useAICoach.ts`, `src/components/AICoachDialog.tsx`.
- **Checklist de conclusão:**
  - [ ] rg "sonner" src/services --glob "!*.test.*" retorna 0
  - [ ] Teste: getMessages com erro mostra "Tentar novamente"
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A49 → resolvido (E113)
- **Evidência a anexar:** Saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E114 — Fazer eNPS, risco de saída e lista de usuários caberem no celular

- **Rastreio:** F190-A1 (planos/PLANO-190-ETAPAS-FRONTEND.md:7267), OBS-F190-111 (planos/PLANO-190-ETAPAS-FRONTEND.md:4446)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E109, E110, E113, E115
- **Objetivo de negócio:** Gestor usa as três telas pelo celular.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** ENPSSubComponents.tsx:386 e ChurnPredictionPanel.tsx:119 têm grid-cols-4 fixo; UsersManager.tsx:305 e users/UserRow.tsx:76 usam grid-cols-12 fixo. Rótulos sem campo: PesosDeTarefa.tsx:228,244,538 e BoardTrailAdminPage.tsx:248-250 (aria-labelledby no Select, que não repassa ao botão).
- **Escopo — fazer:**
  1. grid-cols-2 sm:grid-cols-4 nos dois painéis.
  2. Abaixo de md, esconder o cabeçalho de colunas e empilhar a linha do usuário (nome e caixa em cima; papéis, áreas e menu embaixo).
  3. Ligar os 4 rótulos ao SelectTrigger com htmlFor/id.
- **Escopo — NÃO fazer:** Não mudar paginação. PesosDeTarefa está na PR #1272: partir do código depois dela.
- **Arquivos/objetos esperados:** `src/components/admin/enps/ENPSSubComponents.tsx`, `src/components/ChurnPredictionPanel.tsx`, `src/components/admin/UsersManager.tsx`, `src/components/admin/users/UserRow.tsx`, `src/pages/PesosDeTarefa.tsx`, `src/pages/BoardTrailAdminPage.tsx`.
- **Checklist de conclusão:**
  - [ ] rg "\"grid grid-cols-(4|12) " nos 4 primeiros arquivos retorna 0
  - [ ] Playwright em 375 px: em /admin, aba Usuários, scrollWidth <= clientWidth e o nome tem 120 px ou mais
  - [ ] Teste: getByLabelText("Natureza") e getByLabelText("Departamento") acham o campo
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A1, OBS-F190-111 → resolvido (E114)
- **Evidência a anexar:** Medidas do Playwright · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E115 — Respeitar "menos movimento" nas 9 rolagens feitas por código

- **Rastreio:** F190-A36 (planos/PLANO-190-ETAPAS-FRONTEND.md:7302)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E113, E114, E117, E118
- **Objetivo de negócio:** Quem pede menos movimento não vê a tela deslizar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** src/lib/motionPreference.ts já exporta comportamentoDeRolagem() ("auto" ou "smooth"), mas scrollIntoView usa "smooth" fixo em SkipLinks.tsx:34, StatsGrid.tsx:386, deepLink.ts:15, QuestsList.tsx:44, useDestaqueDeNotificacao.ts:80, usePasswordResetRealtime.ts:35, Postmortems.tsx:306, SecurityRunbook.tsx:332 e TourSpotlight.tsx:128.
- **Escopo — fazer:**
  1. Trocar behavior: "smooth" por behavior: comportamentoDeRolagem() nas 9 chamadas.
  2. Acrescentar a rolagemMovimentoReduzido.test.tsx o caso do deepLink e do SkipLinks.
- **Escopo — NÃO fazer:** Não mudar o destino da rolagem.
- **Arquivos/objetos esperados:** `src/components/accessibility/SkipLinks.tsx`, `src/components/StatsGrid.tsx`, `src/lib/deepLink.ts`, `src/components/manager/QuestsList.tsx`, `src/hooks/useDestaqueDeNotificacao.ts`, `src/hooks/usePasswordResetRealtime.ts`, `src/pages/Postmortems.tsx`, `src/pages/SecurityRunbook.tsx`, `src/components/onboarding/TourSpotlight.tsx`.
- **Checklist de conclusão:**
  - [ ] rg "behavior: \"smooth\"" src --glob "!*.test.*" retorna 0
  - [ ] Teste: com .reduce-motion, o comportamento passado a scrollIntoView é "auto"
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A36 → resolvido (E115)
- **Evidência a anexar:** Saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E116 — Segurar a confirmação até a ação terminar e confirmar a saída da conta

- **Rastreio:** U200-A8 (planos/PLANO-200-ETAPAS-UX-NAVEGACAO.md:6587), U200-A9 (planos/PLANO-200-ETAPAS-UX-NAVEGACAO.md:6588)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E118–E121
- **Objetivo de negócio:** Pessoa vê "Excluindo…" e o erro sem recomeçar; ninguém perde texto digitado ao clicar em Sair.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** ConfirmDialog.tsx:70-75 chama onConfirm e fecha na hora (loading ainda é false). Cerca de 30 telas passam loading/loadingText, que nunca aparecem. MobileDrawer.tsx:94-117 consulta a guarda de navegação antes de sair. CommandPalette.tsx:121-126 e DashboardHeader.tsx:68-72 chamam signOut direto e anunciam "Até logo!" sem tratar erro.
- **Escopo — fazer:**
  1. Aceitar onConfirm que devolve Promise: impedir o fechamento automático do AlertDialogAction, mostrar loadingText, fechar no sucesso e ficar aberta no erro.
  2. Se onConfirm não devolver Promise, manter o comportamento atual.
  3. Converter para mutateAsync QuestsList, PositionsManager, LeaguesManager, ApiKeysAdmin e PlanDetailView.
  4. Extrair do MobileDrawer um hook useSairDaConta (guarda, confirmação, sucesso e erro).
  5. Usar nos três pontos.
  6. Teste nos três com formulário pendente.
- **Escopo — NÃO fazer:** Não mudar textos nem quem pode excluir; não mudar useAuth.signOut.
- **Arquivos/objetos esperados:** `src/components/ConfirmDialog.tsx`, `src/components/manager/QuestsList.tsx`, `src/components/admin/PositionsManager.tsx`, `src/components/admin/LeaguesManager.tsx`, `src/pages/ApiKeysAdmin.tsx`, `src/components/admin/pdi/PlanDetailView.tsx`, `src/test/confirmDialogTexto.test.tsx`, `src/hooks/useSairDaConta.tsx` (novo), `src/components/MobileDrawer.tsx`, `src/components/CommandPalette.tsx`, `src/components/dashboard/DashboardHeader.tsx`.
- **Checklist de conclusão:**
  - [ ] Teste: com Promise pendente a janela segue aberta com o loadingText e o botão desabilitado
  - [ ] Teste: rejeição mantém a janela aberta; sucesso fecha
  - [ ] Teste: onConfirm sem Promise fecha como antes
  - [ ] Teste: com saída bloqueada, os 3 pontos abrem a confirmação e signOut não é chamado
  - [ ] rg "await signOut\(\)" src/components retorna 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: U200-A8, U200-A9 → resolvido (E116)
- **Evidência a anexar:** Saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E117 — Trocar "Carregando..." solto por esqueleto nas telas de administração

- **Rastreio:** U200-A1 (planos/PLANO-200-ETAPAS-UX-NAVEGACAO.md:6580)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E115, E118–E120
- **Objetivo de negócio:** Tela de gestão não pula nem parece travada.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Texto solto em GoalsManager.tsx:371, DevelopmentPlanManager.tsx:124, ENPSDashboard.tsx:180, ENPSSubComponents.tsx:285, ENPSTrendChart.tsx:259, NotificationTemplatesAdmin.tsx:84, PlanDetailView.tsx:61,153, BadgesETitulosAdmin.tsx:192,250,314,416, PromotionsManager.tsx:98 e PurchasesManager.tsx:104. ui/skeleton.tsx já tem os esqueletos.
- **Escopo — fazer:**
  1. Trocar por SkeletonTable/SkeletonList/SkeletonChart com aria-busy e aria-label do que carrega.
- **Escopo — NÃO fazer:** Não mexer em telas do colaborador nem em diálogos pequenos.
- **Arquivos/objetos esperados:** `src/components/admin/BadgesETitulosAdmin.tsx`, `src/components/admin/GoalsManager.tsx`, `src/components/admin/DevelopmentPlanManager.tsx`, `src/components/admin/ENPSDashboard.tsx`, `src/components/admin/ENPSTrendChart.tsx`, `src/components/admin/pdi/PlanDetailView.tsx`, `src/components/shop-admin/PromotionsManager.tsx`, `src/components/shop-admin/PurchasesManager.tsx`.
- **Checklist de conclusão:**
  - [ ] rg ">\s*Carregando" src/components/admin src/components/shop-admin lista só PurchaseGovernanceDialog e o sr-only de OrganizationSettings
  - [ ] Teste: GoalsManager carregando tem aria-busy="true"
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: U200-A1 → resolvido (E117)
- **Evidência a anexar:** Saída do rg antes e depois · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E118 — Comparar no CI as chamadas de RPC do front com os tipos do banco

- **Rastreio:** OBS-RPC-01 (docs/auditoria-rpc-2811.md:43)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E115–E117, E121
- **Objetivo de negócio:** Botão que chama função com argumento errado é barrado antes de publicar.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A auditoria de 28/11 comparou 152 RPCs à mão: 0 nome ou argumento inválido. Ela não virou guarda: nada em scripts/ ou .github repete a checagem. O gerado src/integrations/supabase/types.ts traz nome e argumentos das funções.
- **Escopo — fazer:**
  1. Script em scripts/ci que extrai .rpc("nome", {args}) de src e compara com Functions de types.ts.
  2. Falhar com arquivo:linha para nome ou argumento desconhecido.
  3. Teste unitário com chamada falsa injetada.
  4. Rodar no job quality.
- **Escopo — NÃO fazer:** Não consultar produção no CI; não tentar provar valor aceito, que fica nos testes de cada RPC.
- **Arquivos/objetos esperados:** `scripts/ci/check-rpc-contrato.mjs` (novo), `scripts/ci/check-rpc-contrato.unit.mjs` (novo), `.github/workflows/ci.yml`, `package.json`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] O script termina com 0 na main e imprime quantas RPCs leu (150 ou mais)
  - [ ] Com nome falso injetado termina com 1 e mostra arquivo:linha
  - [ ] O job quality lista o passo novo
  - [ ] CI verde e PR mergeada na `main`
  - [ ] Inventário atualizado: OBS-RPC-01 → resolvido (E118)
- **Evidência a anexar:** Saída do script nos dois casos · **Rollback:** Remover o passo do ci.yml · **Se travar:** registrar o erro aqui e parar (regra 11).

### E119 — Rodar as provas de banco descartável no CI

- **Rastreio:** OBS-E07-07 (estado/07:146-150)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E116, E117, E121, E126
- **Objetivo de negócio:** Regra de prêmio, loja ou liga quebrada no banco é barrada na PR.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** scripts/db-tests tem dezenas de provas SQL e o rodar.sh, que sobe um Postgres descartável. automation.config.json:324-329 o marca como manual e nenhum workflow o chama. Cada prova precisa da migration e do esquema certos, hoje só no comentário inicial e no README.
- **Escopo — fazer:**
  1. Criar scripts/db-tests/manifesto.json: prova, migration e esquema.
  2. Script que roda todas e imprime passou/falhou.
  3. Workflow filtrado por supabase/migrations/** e scripts/db-tests/**.
  4. Prova que já não passa: registrar como item no inventário, sem apagar.
- **Escopo — NÃO fazer:** Não conectar em produção nem usar segredo no job; não mudar migration existente.
- **Arquivos/objetos esperados:** `scripts/db-tests/manifesto.json` (novo), `scripts/db-tests/todas.sh` (novo), `.github/workflows/db-tests.yml` (novo), `scripts/automation.config.json`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] O job lista todas as provas *.sql que não são esquema-*
  - [ ] Trocar um valor esperado numa prova faz o job falhar
  - [ ] PR só de front não dispara o job
  - [ ] CI verde e PR mergeada na `main`
  - [ ] Inventário atualizado: OBS-E07-07 → resolvido (E119)
- **Evidência a anexar:** Links do run verde e do run com falha provocada · **Rollback:** Apagar o workflow · **Se travar:** registrar o erro aqui e parar (regra 11).

### E120 — Só publicar o site depois do quality verde na main

- **Rastreio:** E07-L232 (estado/07:232)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E116, E117, E121, E122
- **Objetivo de negócio:** Duas mudanças boas sozinhas e ruins juntas não vão mais ao ar.
- **Tipo:** config · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A Vercel publica a cada push na main (vercel.json:2-12 só barra ramos de agente). A proteção exige quality na PR com strict=false (lido em 25/12). Só as funções do servidor esperam o quality (deploy-edge-functions.yml:43-87).
- **Escopo — fazer:**
  1. Ativar na Vercel a verificação de deployment que exige o check quality antes de promover (⚠ confirmar se o plano atual oferece).
  2. Se não houver, desligar a promoção automática e promover por workflow após o quality, aceitando cancelled como em deploy-edge-functions.yml:79.
  3. Registrar o caminho de volta rápida em docs/agentes/github-ci.md.
- **Escopo — NÃO fazer:** Não ligar strict=true, que trava a fila de PRs; não alterar os ramos barrados.
- **Arquivos/objetos esperados:** Configuração (⚠️ confirmar), `docs/agentes/github-ci.md`, `.github/workflows/` (⚠ confirmar).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] O deployment do próximo commit só vira produção após o quality success
  - [ ] Ramo de teste com quality vermelho não é promovido
  - [ ] Tempo entre merge e site no ar registrado em 3 merges
  - [ ] CI verde e PR mergeada na `main`, ou ajuste no painel lido de volta com data
  - [ ] Deploy confirmado (id) e comportamento conferido em produção
  - [ ] Inventário atualizado: E07-L232 → resolvido (E120)
- **Evidência a anexar:** Horários do check e da promoção em 3 commits · **Rollback:** Voltar a promoção automática na Vercel · **Se travar:** registrar o erro aqui e parar (regra 11).

### E121 — Ler PDF de verdade no criador de trilhas

- **Rastreio:** E05-L46 (estado/05:46)
- **Onda / ordem:** onda 5 · depois de E074 · paralelizável com E116, E118–E120
- **Objetivo de negócio:** Gestor sobe a apostila em PDF e recebe a trilha certa.
- **Tipo:** edge · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** ai-course-builder/index.ts:102-115 procura texto entre parênteses no arquivo cru. PDF comprimido, o formato comum, dá erro ou texto quebrado. O limite de texto é 60.000 caracteres (:115).
- **Escopo — fazer:**
  1. Trocar o regex por biblioteca de extração compatível com Deno, versão fixada (⚠ confirmar a escolhida no runtime do Supabase).
  2. Limitar páginas e tamanho antes de extrair.
  3. Separar três erros: PDF escaneado, protegido e grande demais.
  4. Teste Deno com 3 PDFs pequenos fictícios: comprimido, com acento e só imagem.
- **Escopo — NÃO fazer:** Não incluir OCR; não guardar o PDF; não mudar o contrato de resposta.
- **Arquivos/objetos esperados:** `supabase/functions/ai-course-builder/index.ts`, `supabase/functions/ai-course-builder/extrairPdf.ts` (novo), `supabase/functions/ai-course-builder/extrairPdf_test.ts` (novo).
- **Checklist de conclusão:**
  - [ ] Teste: PDF comprimido com "Gestão de ação" devolve o texto com acento
  - [ ] Teste: PDF só imagem devolve o erro de escaneado
  - [ ] Em produção, 1 PDF de teste gera rascunho e o rascunho é apagado
  - [ ] CI verde, PR mergeada e função publicada (run de deploy-edge-functions)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E05-L46 → resolvido (E121)
- **Evidência a anexar:** Saída dos testes e o registro da geração · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).
