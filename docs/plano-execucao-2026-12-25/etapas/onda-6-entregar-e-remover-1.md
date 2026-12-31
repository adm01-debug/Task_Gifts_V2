# Onda 6: Entregar o que falta e tirar o que ninguém usa (E132 a E142)

Objetivo: Itens novos já previstos e código sem consumidor. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

Linha cheia = depende de; linha tracejada = espera a decisão do dono.

```mermaid
graph LR
  E017 --> E132 & E136
  E010 --> E134
  E133 --> E134
  E061 --> E136
  E097 --> E147
  E147 --> E148
  E148 --> E149
  E100 --> E150
  E059 --> E153
  D26{{D26}} -.-> E146
  D21{{D21}} -.-> E147 & E148 & E149
  D23{{D23}} -.-> E150
  D27{{D27}} -.-> E151
  D28{{D28}} -.-> E152
  D29{{D29}} -.-> E153
  resto[todas as etapas da onda] --> E154
```

### E132 — Deixar um só sistema de comemoração de nível

- **Rastreio:** E02-L47 (estado/02:47), OBS-E02-14 (estado/02:123)
- **Onda / ordem:** onda 6 · depois de E017 · paralelizável com E133–E135, E137
- **Objetivo de negócio:** Subir de nível nunca dispara duas janelas.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** AchievementSystem.tsx:210 (LevelUpCelebration), :327 (useAchievements) e :351 (Skeleton) duplicam ui/level-up-celebration.tsx; triggerLevelUp do AchievementNotificationContext só é chamado por useAddXp, sem consumidor.
- **Escopo — fazer:**
  1. Remover LevelUpCelebration, useAchievements e SkeletonAchievementSystem de AchievementSystem.tsx.
  2. Tirar levelUp e triggerLevelUp do AchievementNotificationContext e useAddXp de useProfiles.
  3. Remover useLevelUpCelebration de ui/level-up-celebration.tsx.
  4. Ajustar testes.
- **Escopo — NÃO fazer:** Não tocar em addXp nem nos avisos de conquista.
- **Arquivos/objetos esperados:** `src/components/AchievementSystem.tsx`, `src/contexts/AchievementNotificationContext.tsx`, `src/hooks/useProfiles.ts`, `src/components/ui/level-up-celebration.tsx`.
- **Checklist de conclusão:**
  - [ ] rg "triggerLevelUp|useAddXp|SkeletonAchievementSystem|useLevelUpCelebration" src = 0
  - [ ] rg "LevelUpCelebration = |function LevelUpCelebration" src aponta 1 arquivo
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L47, OBS-E02-14 → resolvido (E132)
- **Evidência a anexar:** PR e saída do rg · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E133 — Permitir escolher as perguntas ao criar uma pesquisa

- **Rastreio:** E02-L322 (estado/02:322)
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E132, E138–E140
- **Objetivo de negócio:** RH aplica a pesquisa que precisa, não sempre as mesmas 3 perguntas.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** SurveyCreator.tsx:148-176 grava 3 perguntas fixas; PulseSurveyWidget.tsx:75-144 já responde rating, nps, select e text; pulse_surveys.questions é JSON.
- **Escopo — fazer:**
  1. Criar EditorDePerguntas: adicionar, remover, reordenar, tipo, obrigatória e opções do select.
  2. Abrir com as 3 perguntas atuais preenchidas.
  3. Validar texto não vazio, 1 a 15 perguntas e 2 ou mais opções no select.
  4. No modo SUS, esconder o editor.
- **Escopo — NÃO fazer:** Não permitir editar perguntas de pesquisa com respostas.
- **Arquivos/objetos esperados:** `src/components/forms/EditorDePerguntas.tsx` (novo), `src/components/admin/SurveyCreator.tsx`, `src/test/` (novo teste).
- **Checklist de conclusão:**
  - [ ] Teste: remover 1 e adicionar 2 envia 4 perguntas na ordem da tela
  - [ ] Teste: select com 1 opção impede o envio
  - [ ] Teste: modo SUS envia as 10 perguntas fixas
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L322 → resolvido (E133)
- **Evidência a anexar:** PR e saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E134 — Usar o editor de perguntas nos ciclos de feedback 360

- **Rastreio:** E02-L308 (estado/02:308)
- **Onda / ordem:** onda 6 · depois de E010, E133 · paralelizável com E132, E135–E137
- **Objetivo de negócio:** Ciclo novo nasce com as perguntas que o RH quer medir.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** FeedbackCycleManager.tsx:82 grava questions: []; updateCycle aceita questions (feedbackService.ts:358). FeedbackQuestion tem category e tipos rating, text e select.
- **Escopo — fazer:**
  1. Incluir EditorDePerguntas com campo de categoria e sem o tipo nps.
  2. Pré-preencher ciclo novo com as 4 perguntas do ciclo ativo.
  3. Edição: liberar só com o ciclo em rascunho.
  4. Testes de criar e editar.
- **Escopo — NÃO fazer:** Não alterar perguntas de ciclo iniciado.
- **Arquivos/objetos esperados:** `src/components/admin/FeedbackCycleManager.tsx`, `src/components/forms/EditorDePerguntas.tsx` (⚠️ confirmar), `src/test/feedback360Flow.test.tsx`.
- **Checklist de conclusão:**
  - [ ] rg "questions: \[\]" src/components/admin/FeedbackCycleManager.tsx = 0
  - [ ] Teste: criar ciclo envia 4 perguntas
  - [ ] Teste: ciclo ativo mostra as perguntas sem campo editável
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L308 → resolvido (E134)
- **Evidência a anexar:** PR e saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E135 — Remover os 6 hooks de equipe duplicados

- **Rastreio:** E03-L114, OBS-E03-19, OBS-E03-20, OBS-E03-21, OBS-E03-22, OBS-E03-23, OBS-E03-24
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E132, E134, E136, E137
- **Objetivo de negócio:** Só existe um caminho para mudar equipe e gestor.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** useDepartments.ts:22,30,38,88,108,121 têm 0 importadores; DepartmentsManager.tsx:12 usa useAdminUsers. Os métodos getWithMembers, getTeamMembers, addTeamMember, removeTeamMember e setManager de departmentsService.ts:35-115 só servem a eles e a teste.
- **Escopo — fazer:**
  1. Apagar os 6 hooks e as chaves de cache que sobrarem.
  2. Apagar os 5 métodos e os casos de teste deles; getById só se rg não achar outro uso.
- **Escopo — NÃO fazer:** Não tocar em useDepartments, useCreateDepartment, useUpdateDepartment e useDeleteDepartment.
- **Arquivos/objetos esperados:** `src/hooks/useDepartments.ts`, `src/services/departmentsService.ts`, `src/test/departmentsService.test.ts`.
- **Checklist de conclusão:**
  - [ ] `rg -nw "useDepartment|useDepartmentWithMembers|useTeamMembers|useAddTeamMember|useRemoveTeamMember|useSetManager" src` vazio
  - [ ] `npm run typecheck` e `npm run lint` com código 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: os 7 IDs do rastreio → resolvido (E135)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E136 — Remover os hooks antigos de XP, moedas e sequência

- **Rastreio:** E03-L163, OBS-E03-07, OBS-E03-08, OBS-E03-09, OBS-E03-56
- **Onda / ordem:** onda 6 · depois de E017, E061 · paralelizável com E134, E135, E137, E138
- **Objetivo de negócio:** O front deixa de ter caminho paralelo de economia.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** useAddXp:90, useAddCoins:118 e useIncrementStreak:134 (useProfiles.ts) não têm importador. profilesService.addXp e addCoins continuam vivos (attendanceService.ts:308, missionsService.ts:244). triggerLevelUp do AchievementNotificationContext só servia a useAddXp.
- **Escopo — fazer:**
  1. Apagar os 3 hooks e profilesService.incrementStreak com seus testes.
  2. Remover triggerLevelUp e o estado levelUp do AchievementNotificationContext e a LevelUpCelebration de AchievementSystem.tsx:210.
- **Escopo — NÃO fazer:** Não remover addXp nem addCoins do service; não dropar a função increment_streak do banco.
- **Arquivos/objetos esperados:** `src/hooks/useProfiles.ts`, `src/services/profilesService.ts`, `src/contexts/AchievementNotificationContext.tsx`, `src/components/AchievementSystem.tsx`, `src/test/profilesService.test.ts`.
- **Checklist de conclusão:**
  - [ ] `rg -n "useAddXp|useAddCoins|useIncrementStreak|triggerLevelUp" src` vazio
  - [ ] `npm run typecheck` e `npm test` com código 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L163, OBS-E03-07, OBS-E03-08, OBS-E03-09, OBS-E03-56 → resolvido (E136)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E137 — Remover utilitários de hook sem uso

- **Rastreio:** E03-L113, E03-L176, E03-L198, OBS-E03-25, OBS-E03-26, OBS-E03-27, OBS-E03-28, OBS-E03-29, OBS-E03-30, OBS-E03-31
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E132, E134–E136
- **Objetivo de negócio:** Menos código para manter e menos opção errada para copiar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** 0 importadores fora de teste: useDebounce.ts:35,72; useChartColors.ts:85 (CHART_COLORS segue vivo); useRBAC.ts:296,301; useUnsavedChanges.ts:33; useI18n.ts:133 (useI18nSeguro substitui).
- **Escopo — fazer:**
  1. Apagar useDebouncedCallback, useThrottledCallback, useChartColors, useHasPermission, useCanAccess, useFormDirtyState e useI18nContext.
  2. Apagar o caso useFormDirtyState em useUnsavedChanges.test.tsx:82 e AccessCheckOptions só se ficar sem uso.
- **Escopo — NÃO fazer:** Não remover CHART_COLORS, estiloDaSerie, useDebounce nem useUnsavedChanges.
- **Arquivos/objetos esperados:** `src/hooks/useDebounce.ts`, `src/hooks/useChartColors.ts`, `src/hooks/useRBAC.ts`, `src/hooks/useUnsavedChanges.ts`, `src/hooks/useI18n.ts`, `src/test/useUnsavedChanges.test.tsx`.
- **Checklist de conclusão:**
  - [ ] `rg -n "useDebouncedCallback|useThrottledCallback|useHasPermission|useCanAccess|useFormDirtyState|function useI18nContext|function useChartColors" src` vazio
  - [ ] `npm run typecheck`, `npm run lint` e `npm test` com código 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: os 10 IDs do rastreio → resolvido (E137)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E138 — Remover consultas sem tela: clima, engajamento, leilão, duelo e quiz

- **Rastreio:** E03-L89, E03-L111, E03-L173, OBS-E03-32, OBS-E03-33, OBS-E03-34, OBS-E03-35, OBS-E03-36
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E133, E136, E139, E140
- **Objetivo de negócio:** Sobra só a consulta que alguma tela usa.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** 0 importadores: useClimateSurveys.ts:14, useContinuousEngagement.ts:26, useAuctions.ts:38, useDuels.ts:62, useQuizQuestions.ts:35. Os métodos getSurveyById, getProgress, auctionService.summary, getActiveDuel e getQuestionsWithOptions só servem a eles.
- **Escopo — fazer:**
  1. Apagar os 5 hooks e os 5 métodos, com os casos de teste.
  2. Apagar chaves de cache que fiquem sem uso.
- **Escopo — NÃO fazer:** Não dropar as RPCs get_auction_summary e get_engagement_cycle_progress; não tocar em useQuizQuestion nem useActiveDuels.
- **Arquivos/objetos esperados:** `src/hooks/useClimateSurveys.ts`, `src/hooks/useContinuousEngagement.ts`, `src/hooks/useAuctions.ts`, `src/hooks/useDuels.ts`, `src/hooks/useQuizQuestions.ts`, services (⚠️ confirmar).
- **Checklist de conclusão:**
  - [ ] `rg -nw "useClimateSurvey|useEngagementProgress|useAuctionSummary|useActiveDuel|useQuizQuestionsWithOptions" src` vazio
  - [ ] `npm run typecheck` e `npm test` com código 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: os 8 IDs do rastreio → resolvido (E138)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E139 — Remover hooks sem tela: loja, feed, trilha, PDI, filtros e missão

- **Rastreio:** E03-L144, E03-L158, E03-L179, E03-L186, E03-L187, OBS-E03-05, OBS-E03-06, OBS-E03-37, OBS-E03-38, OBS-E03-39, OBS-E03-40, OBS-E03-41, OBS-E03-42, OBS-E03-43
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E133, E138, E140, E141
- **Objetivo de negócio:** Sobra só o hook que alguma tela usa.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** 0 importadores: useShop.ts:40, useSocialFeed.ts:67, useTrails.ts:28 e :282, usePDIAlerts.ts:227, useSavedFilters.ts:22, useDemographics.ts:107, useScratchCards.ts:31, useMissions.ts:119.
- **Escopo — fazer:**
  1. Apagar os 9 hooks.
  2. Apagar getRewardsByCategory, getUserActivities, getTrailsByDepartment, checkPrerequisitesCompleted, setPreferNotAnswer e updateProgress de missionsService, com seus testes, se rg não achar outro uso.
- **Escopo — NÃO fazer:** Não remover scratchCardService.grant (usado em useTrails.ts:99) nem questsService.updateProgress.
- **Arquivos/objetos esperados:** `src/hooks/useShop.ts`, `src/hooks/useSocialFeed.ts`, `src/hooks/useTrails.ts`, `src/hooks/usePDIAlerts.ts`, `src/hooks/useSavedFilters.ts`, `src/hooks/useDemographics.ts`, `src/hooks/useScratchCards.ts`, `src/hooks/useMissions.ts`.
- **Checklist de conclusão:**
  - [ ] `rg -nw "useShopRewardsByCategory|useUserFeed|useTrailsByDepartment|useCheckPrerequisites|usePDIAlertCounts|useDefaultSavedFilter|useSetPreferNotAnswer|useGrantScratchCard|useUpdateMissionProgress" src` vazio
  - [ ] `npm run typecheck` e `npm test` com código 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: os 14 IDs do rastreio → resolvido (E139)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E140 — Apagar os caminhos antigos que o banco já recusa

- **Rastreio:** E03-L503, E03-L506, E03-L805, E03-L841
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E133, E138, E139, E142
- **Objetivo de negócio:** Ponto, missão, desafio e certificado têm um caminho só.
- **Tipo:** código-backend · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** As funções do servidor existem em produção e a escrita direta é negada. Sobras: attendanceService.ts:224-248, :260-285, :336-345 e o par em check_out (:382); missionsService.ts:252-300; autoChallengesService.ts:139-185 e :229; trailsService.ts:334-355.
- **Escopo — fazer:**
  1. Remover os 4 caminhos e funcaoAusente, se sobrar.
  2. No ponto e na missão, erro da função vira mensagem clara.
  3. Desafios: lançar o erro; AutoChallengesWidget mostra ErrorState.
  4. Ajustar os testes que simulavam função ausente.
- **Escopo — NÃO fazer:** Não mudar as funções do banco; não remover issueCertification, usado na emissão manual (useCertifications.ts:78).
- **Arquivos/objetos esperados:** `src/services/attendanceService.ts`, `src/services/missionsService.ts`, `src/services/autoChallengesService.ts`, `src/services/trailsService.ts`, `src/components/AutoChallengesWidget.tsx`.
- **Checklist de conclusão:**
  - [ ] `rg -n "42883|funcaoAusente|Math.random" src/services` vazio
  - [ ] `rg -n "from\(.attendance_records.\)" -A2 src/services/attendanceService.ts` sem insert
  - [ ] `npm run typecheck`, `npm run lint` e `npm test` com código 0
  - [ ] Em produção, conta de teste conclui trilha e o console não registra "Failed to issue trail certification"
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L503, E03-L506, E03-L805, E03-L841 → resolvido (E140)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E141 — Remover métodos de serviço sem chamador

- **Rastreio:** E03-L513, E03-L520, E03-L539, E03-L808, E03-L831, OBS-SV-01, OBS-SV-05
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E139, E143–E145
- **Objetivo de negócio:** Sobra no código só o que alguma tela usa.
- **Tipo:** código-backend · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Sem chamador fora de teste em 31/12: achievements.hasAchievement; campaignImport.resolveParsed; combo.registerAction; enps.hasResponded; leagues.getPromotionZone/getDemotionZone; 6 de notifications (:37,100,116,163,174,184); 3 de mentorship; pdiGenerator.getTemplatePreview; pulse.getSurvey; quests.createStep; seasonal.getUserProgress; trails.getTrailPrerequisites.
- **Escopo — fazer:**
  1. Repetir o rg de cada nome e apagar o método com seu teste.
  2. Em salesCampaignsService.ts:22-27, tirar do tipo flat, top_only, global_bonus_* e top_n.
  3. Remover otpauth do package.json e do lockfile.
- **Escopo — NÃO fazer:** Não apagar getMyPrivate (caminho documentado) nem métodos já listados em E086, 18, 21, 22 e 24.
- **Arquivos/objetos esperados:** `src/services/` (12 arquivos citados), `src/test/` correspondentes, `package.json`.
- **Checklist de conclusão:**
  - [ ] `rg -nw "resolveParsed|getPromotionZone|getDemotionZone|notifyCompetencyGap|triggerCompetencyAnalysis|createStep" src` vazio
  - [ ] `rg -n "otpauth\"" package.json` vazio
  - [ ] `npm run typecheck`, `npm run lint` e `npm test` com código 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: os 7 IDs do rastreio → resolvido (E141)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E142 — Deixar um serviço só para papéis e permissões

- **Rastreio:** E03-L817 (estado/03:817), E03-L830 (estado/03:830)
- **Onda / ordem:** onda 6 · depois de E001–E005 · paralelizável com E140, E143–E145
- **Objetivo de negócio:** Mudança de papel passa por um caminho único.
- **Tipo:** código-backend · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** rbacService.ts tem 14 métodos sem chamador (:109,120,131,144,165,176,187,200,246,254,287,319,330,399). permissionsService lê as mesmas tabelas e só usePermissions.ts o chama; :46 e :90 sem chamador. A escrita viva é setUserRoles e setRolePermissions, por RPC.
- **Escopo — fazer:**
  1. Apagar os 14 métodos e os testes deles.
  2. Fazer usePermissions usar rbacService e mover o que faltar.
  3. Apagar permissionsService.ts.
- **Escopo — NÃO fazer:** Não mudar setUserRoles, setRolePermissions, RLS nem a tela. Fazer depois de E158.
- **Arquivos/objetos esperados:** `src/services/rbacService.ts`, `src/services/permissionsService.ts`, `src/hooks/usePermissions.ts`, `src/test/rbacService.test.ts`, `src/test/permissionsService.test.ts`.
- **Checklist de conclusão:**
  - [ ] `ls src/services/permissionsService.ts` devolve "No such file"
  - [ ] `rg -n "from\(.user_roles.\)" src/services` sem insert nem delete
  - [ ] Em produção, /admin/permissions lista 44 permissões e a troca de papel de conta de teste persiste
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L817, E03-L830 → resolvido (E142)
- **Evidência a anexar:** Saída dos comandos e captura · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).
