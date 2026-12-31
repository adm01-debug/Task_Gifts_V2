# Matriz de rastreabilidade — Task Gifts V2

364 itens em aberto e 723 excluídos. O número depois dos dois-pontos da fonte é a linha no documento em `2411c77f`. IDs `OBS-…` são itens achados fora das tabelas da auditoria.

## Itens em aberto

| ID | Item | Fonte | Situação | Etapas | Decisão |
| --- | --- | --- | --- | --- | --- |
| E01-L70 | Dashboard executivo sem fonte de eNPS, turnover, absenteísmo e custos | estado/01:70 | 🟨 parcial | E060 | D11 |
| E02-L47 | AchievementSystem: segundo contêiner de conquistas sempre vazio na home | estado/02:47 | ⬛ resíduo | E132 |  |
| E02-L69 | ConfirmDialog: hook useConfirm sem consumidor | estado/02:69 | ⬛ resíduo | E180 |  |
| E02-L72 | DepartmentRankings: indicadores por área sem número | estado/02:72 | 🟨 parcial | E032 | D07 |
| E02-L153 | LiveLeaderboard: tendência inventada e selo Realtime | estado/02:153 | 🟨 parcial | E039 |  |
| E02-L181 | StaggeredItem e StaggeredGrid sem consumidor | estado/02:181 | ⬛ resíduo | E180 |  |
| E02-L184 | TeamChallenges: nome não bate com o conteúdo (duelos) | estado/02:184 | ✅ resolvido (E183) | E183 |  |
| E02-L186 | TrailDependencyTree: standalone calculado e não exibido | estado/02:186 | ⬛ resíduo | E180 |  |
| E02-L196 | GlobalBreadcrumbs: mapa de rotas paralelo | estado/02:196 | ⬛ resíduo | E180 |  |
| E02-L308 | FeedbackCycleManager: ciclo criado sem perguntas | estado/02:308 | 🟨 parcial | E134 |  |
| E02-L322 | SurveyCreator: 3 perguntas fixas, sem editor | estado/02:322 | 🟨 parcial | E133 |  |
| E02-L350 | Barrel shop-admin/index.ts morto | estado/02:350 | ⬛ resíduo | E156 |  |
| E02-L359 | rbac/index.ts reexporta provider e contexto sem consumidor | estado/02:359 | ⬛ resíduo | E156 |  |
| E02-L366 | BIOKRsTab: metas fixas no código | estado/02:366 | 🟨 parcial | E149 | D21 |
| OBS-E01-01 | get_monthly_trends mostra em cada mês o XP atual, não o ganho no mês | estado/01:50 | 🟨 parcial | E041, E042 |  |
| OBS-E01-02 | BI: opção "últimos 12 meses" entrega só 6 | estado/01:50 | ❌ não iniciado | E040 |  |
| OBS-E01-03 | /bi aberto ao gestor, mas as funções exigem admin | estado/01:203 | ❌ não iniciado | E029 | D04 |
| OBS-E01-04 | /quiz/admin: desempenho por categoria vazio para o gestor | estado/01:201 | ❌ não iniciado | E042 |  |
| OBS-E01-05 | Permissões granulares editáveis não mudam acesso nenhum | estado/01:382 | ❌ não iniciado | E031 | D06 |
| OBS-E01-06 | Engrenagem do perfil e atalho "Segurança" levam colaborador a Acesso Negado | estado/01:292 | ❌ não iniciado | E009 |  |
| OBS-E01-07 | Conversões "as any" em chamadas de RPC já tipadas | estado/01:305 | ❌ não iniciado | E156 |  |
| OBS-E01-08 | Imports mortos apontados em 15 páginas | estado/01:61 | ⬛ resíduo | E156 |  |
| OBS-E01-09 | useScrollHeader chamado sem uso em três telas | estado/01:281 | ⬛ resíduo | E156 |  |
| OBS-E01-16 | Invent?rio de p?ginas desatualizado (82 p?ginas, 84 rotas) | estado/01:10 | ? resolvido (E185) | E185 | mapa de rotas recontado: 97 `<Route path>`; 3 publicas, 4 redirects, catch-all, 44 auth, 12 manager, 33 admin |
| OBS-E01-17 | Tabelas publicadas em tempo real: nenhuma em produção | estado/01:128 | ❌ não iniciado | E069, E070 |  |
| OBS-E02-01 | Subir de nível não mostra comemoração nenhuma | estado/02:122 | 🟦 órfão | E017 |  |
| OBS-E02-02 | Humor "da equipe" ainda é o humor do próprio admin | estado/02:401 | ❌ não iniciado | E037 |  |
| OBS-E02-03 | Zero no lugar de "sem registro" no BI e no executivo | estado/02:419 | ❌ não iniciado | E038 |  |
| OBS-E02-04 | Metas dos painéis fixas no código e divergentes entre telas | estado/02:406 | ❌ não iniciado | E097 |  |
| OBS-E02-05 | "Horas de treinamento" prometem média anual e somam todo o histórico | estado/02:372 | 🟨 parcial | E040 |  |
| OBS-E02-06 | Gráfico "XP (milhares)" mostra XP cheio | estado/02:367 | ❌ não iniciado | E040 |  |
| OBS-E02-07 | OKR "Adoção" do BI é só quem bateu ponto hoje | estado/02:366 | ❌ não iniciado | E040 |  |
| OBS-E02-08 | Botão "Agendar Renovação" renova na hora ou falha | estado/02:68 | ❌ não iniciado | E030 | D05 |
| OBS-E02-10 | Metas da home limitadas a 5 sem "Ver todas" | estado/02:86 | ❌ não iniciado | E106 |  |
| OBS-E02-12 | Cinco traços fixos no rodapé do duelo semanal | estado/02:185 | ❌ não iniciado | E043 |  |
| OBS-E02-13 | Faixa de evento anuncia "Drops lendarios detectados" sempre | estado/02:222 | ❌ não iniciado | E043 |  |
| OBS-E02-14 | Dois sistemas de comemoração de nível | estado/02:123 | ⬛ resíduo | E132 |  |
| OBS-E02-15 | Exports sem consumidor em RankingBadge, SectionErrorBoundary e SEOHead | estado/02:245 | ⬛ resíduo | E180 |  |
| OBS-E02-16 | checkIpWhitelisted: caminho de IP superado | estado/02:436 | ⬛ resíduo | E180 |  |
| OBS-E02-17 | actionLabels duplicado em AuditTable | estado/02:361 | ⬛ resíduo | E156 |  |
| OBS-E02-18 | Sobras sem uso: PenaltyRulesManager e TelemetryCharts | estado/02:318 | ⬛ resíduo | E156 |  |
| OBS-E02-20 | Resposta do feedback 360 ignora as perguntas do ciclo | estado/02:308 | ❌ não iniciado | E010 |  |
| OBS-E02-25 | Navegador ainda tenta emitir certificado que o banco já emite | estado/02:67 | ⬛ resíduo | E156 |  |
| OBS-E02-29 | Não existe tabela de metas dos painéis no banco | estado/02:366 | ❌ não iniciado | E147, E148 | D21 |
| OBS-E02-30 | Aplicação da tabela de metas em produção | estado/02:366 | ❌ não iniciado | E148 | D21 |
| OBS-E01-21 | Aplicação em produção das tabelas em tempo real | estado/01:128 | ❌ não iniciado | E070 |  |
| E02-L478 | boss/BossBattleAdminDialog (343 l) | estado/02:478 | pronto, sem uso | E150 | D23 |
| E02-L504 | quiz/MillionaireQuiz (158 l) | estado/02:504 | 🟨 parcial | E011 |  |
| E02-L505 | quiz/MillionaireHelpers (157 l) | estado/02:505 | 🟨 parcial | E011 |  |
| E02-L511 | quiz/AIQuestionGenerator (281 l) | estado/02:511 | ⚠️ a verificar | E074 |  |
| E02-L519 | wager/WagerBulkImportDialog (206 l) | estado/02:519 | pronto, sem uso | E150 | D23 |
| E02-L542 | duels/DuelCard (128 l) | estado/02:542 | 🟨 parcial | E071, E072 |  |
| E02-L622 | Pesquisa contínua (widget de coleta) | estado/02:622 | 🟨 parcial | E126 | D25 |
| E02-L625 | FactorRanking + "Gerar plano" | estado/02:625 | 🟨 parcial | E127 | D25 |
| E02-L628 | BenchmarkComparison (mercado) | estado/02:628 | 🟨 parcial | E047 | D22 |
| E02-L633 | Matriz de risco NR-1 + RiskLevelBadge | estado/02:633 | 🟨 parcial | E130 | D25 |
| E02-L648 | HighPotentialsPanel | estado/02:648 | 🟨 parcial | E044 |  |
| E02-L650 | AICopilotDashboard (alertas + sugestões) | estado/02:650 | 🟨 parcial | E045 |  |
| E02-L657 | AICourseBuilderDialog (gerar trilha por IA) | estado/02:657 | ⚠️ a verificar | E074 |  |
| E02-L665 | OneOnOnePreparationPanel (IA) | estado/02:665 | 🟨 parcial | E045 |  |
| E02-L671 | PositionsList / SuccessionPlanDetails | estado/02:671 | pronto, sem uso | E100 | D23 |
| E02-L793 | index.ts (12 ln) | estado/02:793 | ⬛ resíduo | E181 |  |
| E02-L799 | SessionsPanel.tsx (242) | estado/02:799 | 🟨 parcial | E073 |  |
| E02-L801 | LoginAttemptsPanel.tsx (149) | estado/02:801 | 🟨 parcial | E062 | D13 |
| E02-L890 | SwipeableCard.tsx (187) | estado/02:890 | ⬛ resíduo | E181 |  |
| E02-L891 | SwipeableListItem.tsx (163) | estado/02:891 | ⬛ resíduo | E181 |  |
| E02-L893 | LazyImage.tsx (156) | estado/02:893 | ⬛ resíduo | E181 |  |
| E02-L894 | MobileSkeleton.tsx (145) | estado/02:894 | ⬛ resíduo | E181 |  |
| E02-L895 | SwipeablePage.tsx (92) | estado/02:895 | ⬛ resíduo | E181 |  |
| E02-L897 | MobileInput.tsx (51) | estado/02:897 | ⬛ resíduo | E181 |  |
| E02-L898 | HapticWrapper.tsx (68) | estado/02:898 | ⬛ resíduo | E181 |  |
| OBS-E02M-01 | Mínimo de 5 respondentes num time de 8 pessoas | estado/02:745 | 🟨 parcial | E192 | D31 |
| OBS-E02M-02 | Página da pesquisa promete 10 pilares e 28 fatores | estado/02:622 | 🟨 parcial | E014 |  |
| OBS-E02M-03 | Confidencialidade das respostas de pesquisas e opiniões | estado/02:622 | ⚠️ a verificar | E012, E013 |  |
| OBS-E02M-04 | Banco de perguntas da pesquisa contínua incompleto | estado/02:622 | ❌ não iniciado | E129 | D25 |
| OBS-E02M-05 | Serviço de administração de ciclos e perguntas inexistente | estado/02:622 | ❌ não iniciado | E085 |  |
| OBS-E02M-06 | Referências de mercado incompatíveis gravadas no banco | estado/02:628 | ⬛ resíduo | E098, E099 | D22 |
| OBS-E02M-07 | Aplicação da limpeza das referências de mercado | estado/02:628 | ⬛ resíduo | E099 | D22 |
| OBS-E02M-08 | Aplicação do ajuste de regra de leitura das respostas | estado/02:622 | ⚠️ a verificar | E013 |  |
| OBS-E02M-09 | Rotina diária de fechamento de duelos diretos | estado/02:542 | 🟨 parcial | E072 |  |
| OBS-E02M-10 | Predição de saída calculada sobre dado ausente | estado/02:650 | 🟨 parcial | E046 |  |
| OBS-E02M-11 | Matriz de permissões não governa acesso | estado/02:1015 | 🟨 parcial | E031 | D06 |
| OBS-E02M-12 | Painel de limites oferece campos sem efeito | estado/02:858 | 🟨 parcial | E048 |  |
| OBS-E02M-13 | Metas do BI fixas no código | estado/02:1027 | ❌ não iniciado | E097 | D21 |
| OBS-E02M-14 | ComboShockwave sem consumidor | estado/02:913 | ⬛ resíduo | E181 |  |
| OBS-E02M-21 | Quiz diário promete XP que não é creditado | estado/02:506 | 🟨 parcial | E033 | D08 |
| OBS-E02M-22 | Pessoas sem departamento e sem cargo | estado/02:648 | ❌ não iniciado | E100 | D23 |
| OBS-E02M-23 | Sobra da exportação CSV da integridade das apostas | estado/02:917 | ⬛ resíduo | E181 |  |
| E03-L79 | useAchievements.ts: parte sem uso ou incompleta | estado/03:79 | 🟨 parcial | E018 |  |
| E03-L89 | useAuctions.ts: parte sem uso ou incompleta | estado/03:89 | 🟨 parcial | E138 |  |
| E03-L109 | useCompetencies.ts: parte sem uso ou incompleta | estado/03:109 | ✅ resolvido (E183) | E183 |  |
| E03-L111 | useContinuousEngagement.ts: parte sem uso ou incompleta | estado/03:111 | 🟨 parcial | E138 |  |
| E03-L113 | useDebounce.ts: parte sem uso ou incompleta | estado/03:113 | 🟨 parcial | E137 |  |
| E03-L114 | useDepartments.ts: parte sem uso ou incompleta | estado/03:114 | 🟨 parcial | E135 |  |
| E03-L115 | useDepartmentWars.ts: parte sem uso ou incompleta | estado/03:115 | 🟨 parcial | E111 |  |
| E03-L116 | useDevelopmentPlans.ts: parte sem uso ou incompleta | estado/03:116 | ✅ resolvido (E183) | E183 |  |
| E03-L117 | useDeviceDetection.ts: parte sem uso ou incompleta | estado/03:117 | 🟨 parcial | E049 |  |
| E03-L132 | useHighPotentials.ts: parte sem uso ou incompleta | estado/03:132 | 🟨 parcial | E157 |  |
| E03-L133 | useI18n.ts: parte sem uso ou incompleta | estado/03:133 | 🟨 parcial | E034 | D09 |
| E03-L144 | useMissions.ts: parte sem uso ou incompleta | estado/03:144 | 🟨 parcial | E139 |  |
| E03-L152 | useOneOnOnePreparation.ts: parte sem uso ou incompleta | estado/03:152 | 🟨 parcial | E157 |  |
| E03-L158 | usePDIAlerts.ts: parte sem uso ou incompleta | estado/03:158 | 🟨 parcial | E139 |  |
| E03-L160 | usePermissions.ts: parte sem uso ou incompleta | estado/03:160 | 🟨 parcial | E158 |  |
| E03-L163 | useProfiles.ts: parte sem uso ou incompleta | estado/03:163 | 🟨 parcial | E136 | D12 |
| E03-L173 | useQuizQuestions.ts: parte sem uso ou incompleta | estado/03:173 | 🟨 parcial | E138 |  |
| E03-L176 | useRBAC.ts: parte sem uso ou incompleta | estado/03:176 | 🟨 parcial | E137 |  |
| E03-L179 | useScratchCards.ts: parte sem uso ou incompleta | estado/03:179 | 🟨 parcial | E139 |  |
| E03-L186 | useShop.ts: parte sem uso ou incompleta | estado/03:186 | 🟨 parcial | E139 |  |
| E03-L187 | useSocialFeed.ts: parte sem uso ou incompleta | estado/03:187 | 🟨 parcial | E139 |  |
| E03-L195 | useTrails.ts: parte sem uso ou incompleta | estado/03:195 | 🟨 parcial | E015 |  |
| E03-L198 | useUnsavedChanges.ts: parte sem uso ou incompleta | estado/03:198 | 🟨 parcial | E137 |  |
| E03-L399 | GamificationContext.tsx: parte sem uso ou incompleta | estado/03:399 | 🟨 parcial | E017 |  |
| E03-L408 | formatters.ts: sobra sem uso | estado/03:408 | ✅ resolvido (E182) | E182 |  |
| E03-L409 | validators.ts: sobra sem uso | estado/03:409 | ✅ resolvido (E182) | E182 |  |
| E03-L410 | texts.ts: sobra sem uso | estado/03:410 | ✅ resolvido (E182) | E182 |  |
| E03-L411 | charts.ts: sobra sem uso | estado/03:411 | ✅ resolvido (E182) | E182 |  |
| E03-L412 | goals.ts: sobra sem uso | estado/03:412 | ✅ resolvido (E182) | E182 |  |
| OBS-E03-01 | useUpdateTrail: ligar no botão Publicar da trilha | estado/03:221-296 | 🟦 órfão | E015 |  |
| OBS-E03-02 | useDeleteTrail: ligar na edição da trilha | estado/03:221-296 | 🟦 órfão | E107 |  |
| OBS-E03-03 | useAddPrerequisite: ligar na tela de pré-requisitos | estado/03:221-296 | 🟦 órfão | E108 |  |
| OBS-E03-04 | useRemovePrerequisite: ligar na tela de pré-requisitos | estado/03:221-296 | 🟦 órfão | E108 |  |
| OBS-E03-05 | useTrailsByDepartment: remover (LearningTrails já filtra) | estado/03:221-296 | 🟦 órfão | E139 |  |
| OBS-E03-06 | useCheckPrerequisites: remover (LearningTrails.tsx:58-64 já calcula) | estado/03:221-296 | 🟦 órfão | E139 |  |
| OBS-E03-07 | useIncrementStreak: remover; a sequência passa ao servidor | estado/03:221-296 | 🟦 órfão | E136 | D12 |
| OBS-E03-08 | useAddXp: remover; a celebração vem da mudança de nível | estado/03:221-296 | 🟦 órfão | E136 |  |
| OBS-E03-09 | useAddCoins: remover; crédito é do servidor | estado/03:221-296 | 🟦 órfão | E136 |  |
| OBS-E03-10 | useGamification: ligar na celebração de nível | estado/03:399 | 🟦 órfão | E017 |  |
| OBS-E03-11 | useGamificationSafe: remover junto da ligação da celebração | estado/03:399 | 🟦 órfão | E017 |  |
| OBS-E03-12 | useCheckComboAchievements: ligar no indicador de combo | estado/03:221-296 | 🟦 órfão | E018 |  |
| OBS-E03-13 | useUnlockAchievement: remover (services desbloqueiam; aviso vem por notificação) | estado/03:221-296 | 🟦 órfão | E018 |  |
| OBS-E03-15 | useUpdateDepartmentWar: ligar na edição de guerra em rascunho | estado/03:221-296 | 🟦 órfão | E111 |  |
| OBS-E03-16 | useHighPotentials: ligar no lugar da variante manual | estado/03:221-296 | 🟦 órfão | E157 |  |
| OBS-E03-17 | useTopHighPotentials: remover | estado/03:221-296 | 🟦 órfão | E157 |  |
| OBS-E03-18 | useOneOnOnePreparation: ligar no lugar da variante manual | estado/03:221-296 | 🟦 órfão | E157 |  |
| OBS-E03-19 | useDepartment: remover (sem tela que use) | estado/03:221-296 | 🟦 órfão | E135 |  |
| OBS-E03-20 | useDepartmentWithMembers: remover (sem tela que use) | estado/03:221-296 | 🟦 órfão | E135 |  |
| OBS-E03-21 | useTeamMembers: remover (sem tela que use) | estado/03:221-296 | 🟦 órfão | E135 |  |
| OBS-E03-22 | useAddTeamMember: remover (useAdminUsers já faz) | estado/03:221-296 | 🟦 órfão | E135 |  |
| OBS-E03-23 | useRemoveTeamMember: remover (useAdminUsers já faz) | estado/03:221-296 | 🟦 órfão | E135 |  |
| OBS-E03-24 | useSetManager: remover (useAdminUsers já faz) | estado/03:221-296 | 🟦 órfão | E135 |  |
| OBS-E03-25 | useDebouncedCallback: remover | estado/03:221-296 | 🟦 órfão | E137 |  |
| OBS-E03-26 | useThrottledCallback: remover | estado/03:221-296 | 🟦 órfão | E137 |  |
| OBS-E03-27 | useChartColors: remover (só CHART_COLORS é usado) | estado/03:221-296 | 🟦 órfão | E137 |  |
| OBS-E03-28 | useHasPermission: remover | estado/03:221-296 | 🟦 órfão | E137 |  |
| OBS-E03-29 | useCanAccess: remover | estado/03:221-296 | 🟦 órfão | E137 |  |
| OBS-E03-30 | useFormDirtyState: remover com o caso de teste | estado/03:221-296 | 🟦 órfão | E137 |  |
| OBS-E03-31 | useI18nContext: remover (useI18nSeguro substitui) | estado/03:221-296 | 🟦 órfão | E137 |  |
| OBS-E03-32 | useClimateSurvey: remover (admin usa a lista) | estado/03:221-296 | 🟦 órfão | E138 |  |
| OBS-E03-33 | useEngagementProgress: remover (widget já mostra o progresso) | estado/03:221-296 | 🟦 órfão | E138 |  |
| OBS-E03-34 | useAuctionSummary: remover | estado/03:221-296 | 🟦 órfão | E138 |  |
| OBS-E03-35 | useActiveDuel: remover | estado/03:221-296 | 🟦 órfão | E138 |  |
| OBS-E03-36 | useQuizQuestionsWithOptions: remover | estado/03:221-296 | 🟦 órfão | E138 |  |
| OBS-E03-37 | useShopRewardsByCategory: remover | estado/03:221-296 | 🟦 órfão | E139 |  |
| OBS-E03-38 | useUserFeed: remover | estado/03:221-296 | 🟦 órfão | E139 |  |
| OBS-E03-39 | usePDIAlertCounts: remover | estado/03:221-296 | 🟦 órfão | E139 |  |
| OBS-E03-40 | useDefaultSavedFilter: remover (SavedFiltersBar.tsx:108 já aplica) | estado/03:221-296 | 🟦 órfão | E139 |  |
| OBS-E03-41 | useSetPreferNotAnswer: remover (MyDemographicValuesCard.tsx:282 já grava) | estado/03:221-296 | 🟦 órfão | E139 |  |
| OBS-E03-42 | useGrantScratchCard: remover (useTrails.ts:99 chama o service) | estado/03:221-296 | 🟦 órfão | E139 |  |
| OBS-E03-43 | useUpdateMissionProgress: remover | estado/03:221-296 | 🟦 órfão | E139 |  |
| OBS-E03-44 | Trilha em rascunho some: nenhuma tela lista nem publica | src/components/trails/TrailFormDialog.tsx:99 | ❌ não iniciado | E016 |  |
| OBS-E03-45 | Dados da trilha não podem ser corrigidos depois de criados | src/services/trailsService.ts:400 | ❌ não iniciado | E107 |  |
| OBS-E03-46 | Pré-requisito e publicação só valem na tela | src/pages/LearningTrails.tsx:58 | 🟨 parcial | E109, E110 |  |
| OBS-E03-47 | Sequência do perfil é sempre 0: ninguém a grava | src/components/dashboard/DashboardHeader.tsx:217 | ❌ não iniciado | E061, E110 | D12 |
| OBS-E03-48 | Subir de nível não mostra celebração | src/services/profilesService.ts:240 | ❌ não iniciado | E017 |  |
| OBS-E03-49 | getUnreadAlerts e markAlertAsRead sem uso | src/hooks/useDeviceDetection.ts:137 | ⬛ resíduo | E049 |  |
| OBS-E03-50 | Painel "Tentativas de login" parou de receber registro | src/hooks/useLoginLockout.ts:11 | ❌ não iniciado | E062 | D13 |
| OBS-E03-51 | Desafio de evento sazonal não avança; missão e desafio semanal já avançam pelo… | planos/PLANO-190-ETAPAS-FRONTEND.md:931 | 🟨 parcial | E086, E087 |  |
| OBS-E03-52 | Tabela de hooks ?rf?os lista 92 fun??es antigas | estado/03:221-296 | ? resolvido (E185) | E185 | tabela B refeita: 42 orfaos de 578 hooks em 162 arquivos (recontagem 2026-12-31) |
| OBS-E03-53 | Achado "i18n é uma casca" | estado/03:417 | 🟨 parcial | E034 | D09 |
| OBS-E03-55 | Dois RBAC e quatro colisões de nome | estado/03:427 | 🟨 parcial | E158 |  |
| OBS-E03-56 | Hooks de gravação sem nenhum chamador | estado/03:436 | 🟨 parcial | E136 |  |
| OBS-E03-58 | Rotina e número de segurança leem a tabela de tentativas parada | src/hooks/useLoginLockout.ts:11 | ❌ não iniciado | E063 | D13 |
| OBS-E03-59 | Avanço do desafio sazonal ainda sem valer em produção | planos/PLANO-190-ETAPAS-FRONTEND.md:931 | ❌ não iniciado | E087 |  |
| E03-L503 | attendanceService: ponto no servidor, com caminho antigo sobrando | estado/03:503 | ⬛ resíduo | E140 |  |
| E03-L506 | autoChallengesService: sorteio de desafios no navegador como reserva | estado/03:506 | ⬛ resíduo | E140 |  |
| E03-L513 | campaignImportService: resolveParsed duplicado | estado/03:513 | ⬛ resíduo | E141 |  |
| E03-L516 | certificationsService: validade conta mês como 30 dias | estado/03:516 | 🟨 parcial | E091, E092 |  |
| E03-L520 | comboService: registerAction sem uso | estado/03:520 | ⬛ resíduo | E141 |  |
| E03-L521 | competencyService: nota de competência é uma conta de atividade | estado/03:521 | ❌ não iniciado | E064 | D14 |
| E03-L534 | feedbackService: falta impedir duas respostas ao mesmo pedido no banco | estado/03:534 | 🟨 parcial | E089, E092 |  |
| E03-L535 | goalsService: progresso da meta é calculado no navegador | estado/03:535 | 🟨 parcial | E088, E092 |  |
| E03-L536 | highPotentialService: dois indicadores sem fonte entram como zero | estado/03:536 | 🟨 parcial | E054 |  |
| E03-L539 | leaguesService: zonas de promoção e queda sem chamador | estado/03:539 | ⬛ resíduo | E141 |  |
| E03-L555 | Segredos das funções de IA sem registro no repositório | estado/03:555 | ✅ resolvido (E186) | E186 |  |
| E03-L805 | missionsService: resgate no servidor, com caminho antigo sobrando | estado/03:805 | ⬛ resíduo | E140 |  |
| E03-L806 | moodTrackerService: painel baixa a linha inteira de humor | estado/03:806 | 🟨 parcial | E050 |  |
| E03-L808 | notificationsService: 6 métodos sem chamador | estado/03:808 | ⬛ resíduo | E141 |  |
| E03-L811 | oneOnOnePreparationService: falha de leitura vira "sem dado" | estado/03:811 | 🟨 parcial | E052 |  |
| E03-L813 | organizationService: erro igual a "sem organização" | estado/03:813 | 🟨 parcial | E053 |  |
| E03-L814 | passwordResetService: consulta por linha e métodos mortos | estado/03:814 | 🟨 parcial | E053 |  |
| E03-L817 | permissionsService: segundo serviço para as mesmas tabelas | estado/03:817 | 🟨 parcial | E142 |  |
| E03-L822 | pulseSurveysService: adesão corrigida; regra de leitura da resposta a ajustar | estado/03:822 | 🟨 parcial | E019, E020 |  |
| E03-L824 | pushHistoryService: falha aparece como "nenhum histórico" | estado/03:824 | 🟨 parcial | E053 |  |
| E03-L825 | pushSubscriptionService: listas escondem a falha | estado/03:825 | 🟨 parcial | E053 |  |
| E03-L829 | quizStatsService: perguntas mais difíceis somadas no navegador | estado/03:829 | 🟨 parcial | E090, E092 |  |
| E03-L830 | rbacService: 14 métodos sem chamador | estado/03:830 | ⬛ resíduo | E142 |  |
| E03-L831 | salesCampaignsService: tipos de rateio que nada aplica | estado/03:831 | ⬛ resíduo | E141 |  |
| E03-L834 | securityService: limites e IP sem validação no formulário | estado/03:834 | 🟨 parcial | E112 |  |
| E03-L838 | successionService: tempo de casa e risco de saída do titular são falsos | estado/03:838 | 🟨 parcial | E054 |  |
| E03-L841 | trailsService: emissão de certificado ainda tentada no navegador | estado/03:841 | ⬛ resíduo | E140 |  |
| E03-L862 | Segredos de reward-approval-review sem registro no .env.example | estado/03:862 | ✅ resolvido (E186) | E186 |  |
| E03-L863 | Segredos de push-public-key sem registro no .env.example | estado/03:863 | ✅ resolvido (E186) | E186 |  |
| E03-L864 | Segredos de push-device-revoked sem registro no .env.example | estado/03:864 | ✅ resolvido (E186) | E186 |  |
| E03-L865 | Segredos de send-campaign-push sem registro no .env.example | estado/03:865 | ✅ resolvido (E186) | E186 |  |
| E03-L1095 | auctionEngine.ts: cópia de regra do banco sem uso | estado/03:1095 | resolvido | resolvido (E184) |  |
| E03-L1104 | bossAlerts.ts: cópia de regra do banco sem uso | estado/03:1104 | resolvido | resolvido (E184) |  |
| E03-L1105 | bossAutoHooks.ts: cópia de regra do banco sem uso | estado/03:1105 | resolvido | resolvido (E184) |  |
| E03-L1122 | campaignTeamSplitRevert.ts: cópia de regra do banco sem uso | estado/03:1122 | resolvido | resolvido (E184) |  |
| E03-L1123 | cardPackNotifications.ts: cópia de regra do banco sem uso | estado/03:1123 | resolvido | resolvido (E184) |  |
| E03-L1124 | cardPackTriggers.ts: cópia de regra do banco sem uso | estado/03:1124 | resolvido | resolvido (E184) |  |
| E03-L1176 | pushOutbox.ts: cópia de regra do banco sem uso | estado/03:1176 | resolvido | resolvido (E184) |  |
| E03-L1197 | warAutoHooks.ts: cópia de regra do banco sem uso | estado/03:1197 | resolvido | resolvido (E184) |  |
| E03-L1096 | authValidations: senha não verificada aparece como segura | estado/03:1096 | ❌ não iniciado | E051 |  |
| E03-L1136 | engagementInsights.ts depende de um serviço em execução | estado/03:1136 | resolvido | resolvido (E184) |  |
| E03-L1189 | validations.ts: 12 de 25 esquemas sem uso | estado/03:1189 | resolvido | resolvido (E184) |  |
| E03-L1193 | wagerIntegrityExport.ts: exportação retirada, código ficou | estado/03:1193 | ⬛ resíduo | E145 |  |
| E03-L1196 | wagerScheduleExport.ts: planilha sem botão | estado/03:1196 | ⬛ resíduo | E145 |  |
| OBS-SV-01 | Métodos de serviço que ninguém chama, fora dos já listados | estado/03:582 | ⬛ resíduo | E141 |  |
| OBS-SV-02 | Nota 0 some do NPS da pesquisa rápida | estado/03:822 | ❌ não iniciado | E050 |  |
| OBS-SV-03 | eNPS: regra de leitura das respostas no banco | estado/03:531 | ❌ não iniciado | E020 |  |
| OBS-SV-04 | Regra de dinheiro copiada no front sem conferência com o banco | estado/03:1782 | ❌ não iniciado | E159 |  |
| OBS-SV-05 | Dependência otpauth sem uso | estado/03:931 | ⬛ resíduo | E141 |  |
| OBS-SV-06 | Outras sobras da exportação retirada | estado/03:1700 | ⬛ resíduo | E145 |  |
| OBS-SV-07 | Invent?rio de servi?os e lib com achados vencidos | estado/03:476 | ? resolvido (E185) | E185 | achados 1-5 e refactors riscados/anotados com o estado de 2026-12-31 |
| OBS-SV-08 | Potenciais e sucessão tratam falha de leitura como "ninguém" | estado/03:516 | ❌ não iniciado | E052 |  |
| OBS-SV-09 | Quatro regras de serviço ainda sem valer em produção | estado/03:1782 | ❌ não iniciado | E092 |  |
| E05-L44 | admin-alerts: 7 regras de alerta do painel do admin | estado/05:44 | 🟨 parcial | E058 |  |
| E05-L45 | ai-coach: conversa com o coach de IA | estado/05:45 | ⚠️ a verificar | E074 |  |
| E05-L46 | ai-course-builder: PDF lido por expressão regular | estado/05:46 | 🟨 parcial | E121 |  |
| E05-L51 | burn-rate-monitor | estado/05:51 | 🟨 parcial | E059 |  |
| E05-L53 | churn-prediction: risco de desligamento por IA | estado/05:53 | 🟨 parcial | E046 |  |
| E05-L57 | detect-new-device: registro e e-mail de novo aparelho | estado/05:57 | 🟨 parcial | E152 | D28 |
| E05-L59 | error-budget-monitor | estado/05:59 | 🟨 parcial | E059 |  |
| E05-L63 | generate-quiz-questions | estado/05:63 | ⚠️ a verificar | E074 |  |
| E05-L67 | reward-approval-review | estado/05:67 | ⚠️ a verificar | E074 |  |
| E06-L36 | Sentry do front desligado | estado/06:36 | 🟨 parcial | E079 | D19 |
| E06-L37 | Sentry das Edge Functions desligado | estado/06:37 | 🟨 parcial | E079 | D19 |
| E06-L39 | Web Push: entrega real nunca provada | estado/06:39 | ⚠️ a verificar | E075 |  |
| E06-L41 | E-mail pelo Resend com remetente de teste | estado/06:41 | 🟨 parcial | E152 | D28 |
| E06-L43 | E-mail transacional: um único envio, inativo | estado/06:43 | 🟨 parcial | E152 | D28 |
| E06-L44 | IA: provedor atual sem uso comprovado | estado/06:44 | ⚠️ a verificar | E074 |  |
| E06-L45 | Webhooks de saída: nenhum evento é enviado sozinho | estado/06:45 | 🟦 órfão | E035 | D10 |
| E06-L51 | Limite de uso das funções depende de Upstash | estado/06:51 | 🟨 parcial | E122, E123 |  |
| E06-L52 | Slack como canal de alerta | estado/06:52 | 🟨 parcial | E153 | D29 |
| E06-L103 | VITE_SENTRY_DSN | estado/06:103 | 🟨 parcial | E079 | D19 |
| E07-L42 | Storybook sem verificação automática | estado/07:42 | ❌ não iniciado | E176 |  |
| E07-L206 | CI: PDF de auditoria | estado/07:206 | ⬛ resíduo | E144 |  |
| E07-L232 | Site publica sem esperar o CI da main | estado/07:232 | 🟨 parcial | E120 |  |
| E07-L233 | Resto do caminho Lovable | estado/07:233 | ⬛ resíduo | E151 | D27 |
| E07-L236 | ESLint com variável não usada desligada | estado/07:236 | ❌ não iniciado | E169 |  |
| E07-L238 | Teste de push que não testa o código real | estado/07:238 | 🟨 parcial | E166 |  |
| E07-L242 | PWA nunca validada por teste | estado/07:242 | 🟨 parcial | E166 |  |
| E07-L245 | CSP com script embutido liberado | estado/07:245 | ❌ não iniciado | E174 |  |
| E07-L255 | Mapa de código do Sentry não é enviado | estado/07:255 | 🟨 parcial | E128 | D19 |
| E07-L258 | Variáveis de servidor sem modelo | estado/07:258 | ✅ resolvido (E186) | E186 |  |
| E07-L259 | CI: custo do PDF de auditoria | estado/07:259 | ⬛ resíduo | E144 |  |
| E07-L263 | vitest com tempo limite alto | estado/07:263 | 🟨 parcial | E165 |  |
| OBS-E04-01 | Política das tabelas de configuração (seção 7 da fonte) | estado/04:238-241 | 🟨 parcial | E094, E095 |  |
| OBS-E04-02 | Ajuste da política de configuração aplicado em produção | estado/04:238-241 | 🟨 parcial | E095 |  |
| OBS-E04-03 | 4 contas de demonstração seguem no banco com XP e lances | estado/04:267 | ⬛ resíduo | E065, E066 | D15 |
| OBS-E04-06 | Retirada das contas de demonstração aplicada em produção | estado/04:267 | ⬛ resíduo | E066 | D15 |
| OBS-E05-01 | _shared/cache.ts sem nenhum importador | estado/05:90 | 🟦 órfão | E143 |  |
| OBS-E05-02 | Reserva de idempotência de webhook sem chamador | estado/05:12 | 🟦 órfão | E143 |  |
| OBS-E05-05 | Contagem de uso no banco publicada nas funções | estado/05:87 | 🟨 parcial | E123 |  |
| OBS-E06-02 | Tela de chaves de API emite chave que nenhum serviço aceita | estado/06:200 | 🟦 órfão | E035 | D10 |
| OBS-E07-01 | 5 suítes de simulação testam cópia da regra do banco | estado/07:298-308 | 🟨 parcial | E175 |  |
| OBS-E07-02 | Nenhuma checagem de sintaxe dos workflows | estado/07:220-221 | ❌ não iniciado | E176 |  |
| OBS-E08-01 | Rotação pendente do item OBS-E08-01 | estado/08:880-885 | ⚠️ a verificar | E076 |  |
| OBS-RPC-01 | Auditoria de RPC compara nome, não valor aceito | docs/auditoria-rpc-2811.md:43 | 🟨 parcial | E118 |  |
| OBS-E07-07 | Provas de banco descartável não rodam no CI | estado/07:146-150 | ❌ não iniciado | E119 |  |
| F190-A1 | Grids com grid-cols-3/4/7 sem breakpoint responsivo | planos/PLANO-190-ETAPAS-FRONTEND.md:7267 | 🟨 parcial | E114 |  |
| F190-A7 | Tipar as RPCs de economia e regenerar types.ts em vez de (supabase as any) | planos/PLANO-190-ETAPAS-FRONTEND.md:7273 | 🟨 parcial | E093 |  |
| F190-A9 | Padronizar contrato de erro dos services (hoje alguns lançam, outros devolvem… | planos/PLANO-190-ETAPAS-FRONTEND.md:7275 | 🟨 parcial | E056 |  |
| F190-A15 | Trocar os testes que reimplementam a função dentro do próprio teste por imports… | planos/PLANO-190-ETAPAS-FRONTEND.md:7281 | 🟨 parcial | E166 |  |
| F190-A16 | Trocar o mock encadeado por fila de resultados (mockResolvedValueOnce) por um… | planos/PLANO-190-ETAPAS-FRONTEND.md:7282 | 🟨 parcial | E167 |  |
| F190-A17 | Ativar noUnusedLocals/noUnusedParameters (468 erros medidos) e reativar… | planos/PLANO-190-ETAPAS-FRONTEND.md:7283 | ❌ não iniciado | E169 |  |
| F190-A18 | Definir VITE_APP_VERSION e publicar source maps no Sentry (release hoje é… | planos/PLANO-190-ETAPAS-FRONTEND.md:7284 | 🟨 parcial | E079 | D19 |
| F190-A20 | Mover a orquestração de kudos (XP, notificação, missão do destinatário) para o… | planos/PLANO-190-ETAPAS-FRONTEND.md:7286 | 🟨 parcial | E021, E023 |  |
| F190-A21 | react-hook-form + zod só em 2 telas; schemas centrais quase sem uso | planos/PLANO-190-ETAPAS-FRONTEND.md:7287 | 🟨 parcial | E025 |  |
| F190-A27 | Remover o setSession manual do hash e deixar o supabase-js tratar o callback | planos/PLANO-190-ETAPAS-FRONTEND.md:7293 | ❌ não iniciado | E163 |  |
| F190-A36 | Não forçar scroll-behavior: smooth quando o usuário pede menos movimento | planos/PLANO-190-ETAPAS-FRONTEND.md:7302 | 🟨 parcial | E115 |  |
| F190-A44 | theme_color incoerente: laranja no HTML, indigo no manifest, roxo na pagina… | planos/PLANO-190-ETAPAS-FRONTEND.md:7310 | 🟨 parcial | E164 |  |
| F190-A49 | Tirar toast/UI das camadas de service e centralizar mensagens de erro | planos/PLANO-190-ETAPAS-FRONTEND.md:7315 | 🟨 parcial | E113 |  |
| F190-A51 | Evitar console.warn direto e upsert de perfil no cliente em leaguesService | planos/PLANO-190-ETAPAS-FRONTEND.md:7317 | 🟨 parcial | E168 |  |
| F190-A55 | Tirar Sentry/analytics/manifest do filtro de erros de console do smoke | planos/PLANO-190-ETAPAS-FRONTEND.md:7321 | ❌ não iniciado | E165 |  |
| F190-A56 | Revisar vmThreads e testTimeout de 60 s no vitest | planos/PLANO-190-ETAPAS-FRONTEND.md:7322 | 🟨 parcial | E165 |  |
| F190-A58 | Regravar dependabot.yml sem BOM e sem mojibake nos comentários | planos/PLANO-190-ETAPAS-FRONTEND.md:7324 | 🟨 parcial | E165 |  |
| F190-A70 | Quebrar o componente Pdi() de 440 linhas e o ExecutiveMonthlyReport() de 625… | planos/PLANO-190-ETAPAS-FRONTEND.md:7336 | ❌ não iniciado | E172 |  |
| F190-A71 | Trocar supabase.auth.getUser() por userId do contexto nos services | planos/PLANO-190-ETAPAS-FRONTEND.md:7337 | 🟨 parcial | E168 |  |
| F190-A75 | Tirar acessos diretos ao supabase de páginas, componentes e hooks (94 .from()… | planos/PLANO-190-ETAPAS-FRONTEND.md:7341 | 🟨 parcial | E173 |  |
| F190-A76 | Habilitar noUncheckedIndexedAccess em etapas (1105 erros medidos) nas pastas de… | planos/PLANO-190-ETAPAS-FRONTEND.md:7342 | ❌ não iniciado | E171 |  |
| U200-A1 | Trocar textos soltos 'Carregando...' em telas de admin por skeleton de tabela | planos/PLANO-200-ETAPAS-UX-NAVEGACAO.md:6580 | 🟨 parcial | E117 |  |
| U200-A5 | Mapa unico de icones por acao (editar, excluir, voltar, salvar, fechar) | planos/PLANO-200-ETAPAS-UX-NAVEGACAO.md:6584 | 🟨 parcial | E160 |  |
| U200-A8 | Sair da conta pede confirmacao quando ha trabalho pendente e confirma o… | planos/PLANO-200-ETAPAS-UX-NAVEGACAO.md:6587 | 🟨 parcial | E116 |  |
| U200-A9 | Estado de acao em lote e botoes com rotulo de acao (nao 'SINCRONIZANDO...') em… | planos/PLANO-200-ETAPAS-UX-NAVEGACAO.md:6588 | 🟨 parcial | E116 |  |
| OBS-F190-87 | Mensagens técnicas do banco na tela | planos/PLANO-190-ETAPAS-FRONTEND.md:3653 | 🟨 parcial | E055 |  |
| OBS-F190-111 | Rótulos ligados aos campos | planos/PLANO-190-ETAPAS-FRONTEND.md:4446 | 🟨 parcial | E114 |  |
| OBS-F190-128 | Consultas repetidas em eNPS e 1:1 | planos/PLANO-190-ETAPAS-FRONTEND.md:5039 | 🟨 parcial | E170 |  |
| OBS-F190-165 | Seletor de idioma que quase não traduz | planos/PLANO-190-ETAPAS-FRONTEND.md:6254 | 🟨 parcial | E034 | D09 |
| OBS-F190-190 | Login com Google | planos/PLANO-190-ETAPAS-FRONTEND.md:7226 | 🟨 parcial | E151 | D27 |
| OBS-E09-01 | Painel e varredura de tentativas de login sem quem alimente | estado/09:423 | 🟦 órfão | E062 | D13 |
| OBS-E09-02 | Medição de navegação construída e desligada | estado/09:995 | 🟨 parcial | E078 | D18 |
| OBS-E09-03 | Editor de trilha aceita vídeo que o player bloqueia | estado/09:98 | ❌ não iniciado | E026 |  |
| OBS-E09-04 | Guardas de texto e de botão fora do CI | estado/09:562 | 🟨 parcial | E161 |  |
| OBS-E09-12 | Desfazer remoção de membro sem teste | estado/09:630 | ❌ não iniciado | E166 |  |
| OBS-E09-13 | Desfazer comentário cria outro registro | estado/09:631 | 🟨 parcial | E057 |  |
| OBS-E09-16 | Área de toque e zoom 400% nunca medidos | estado/09:670 | ⚠️ a verificar | E162 |  |
| OBS-E09-17 | Rodada de usabilidade com 5 pessoas por perfil | estado/09:755 | 🟨 parcial | E192 | D32 |
| OBS-E09-18 | Linha de base dos indicadores de navegação | estado/09:756 | ⚠️ a verificar | E189 | D18 |
| OBS-E09-19 | Sentry escrito e sem endereço em produção (residual das etapas 186 e 191) | estado/09:757 | 🟨 parcial | E079 | D19 |
| OBS-BK-01 | Editar pergunta do quiz desfaz o que se digita | src/pages/QuizAdmin.tsx:82 | ❌ não iniciado | E024 |  |
| OBS-BK-02 | Aviso de missão atribuída e de desafio nunca chega | src/services/questsService.ts:195 | ❌ não iniciado | E022, E023 |  |
| OBS-BK-03 | Exceção de script embutido na proteção das páginas | vercel.json:86 | 🟨 parcial | E174 |  |
| OBS-BK-04 | Avisos a terceiros gravados pelo navegador | src/services/kudosService.ts:232 | ❌ não iniciado | E023 |  |
| OBS-BK-06 | Falha de leitura escondida em permissões e comentários | planos/PLANO-190-ETAPAS-FRONTEND.md:7275 | 🟨 parcial | E057 |  |
| P01-a | Rotação pendente do item P01 | pendencias/01-mcp-json-com-segredo.md:31-44 | ⚠️ a verificar | E076 | D16 |
| OBS-P07-01 | Entrada na liga ainda é gravada pelo navegador | src/services/leaguesService.ts:141-147 | 🟨 parcial | E081, E082 |  |
| OBS-P07-02 | Retirar o caminho antigo de gravação da liga | banco de produção, tabela user_leagues | ❌ não iniciado | E082 |  |
| P10-a | Checagem única de papel nas funções de servidor | pendencias/10-2fa-sem-enforcement-no-servidor.md:94-96 | ❌ não iniciado | E103 |  |
| P10-b | Mesma regra na leitura de equipe pelo gestor | pendencias/10-2fa-sem-enforcement-no-servidor.md:94-96 | ❌ não iniciado | E104, E105 |  |
| OBS-P10-01 | Aplicar no banco a mesma regra de leitura do gestor | pendencias/10-2fa-sem-enforcement-no-servidor.md:94-96 | ❌ não iniciado | E105 |  |
| P15-a | Competências exigidas por cargo e avaliação de competência por pessoa | pendencias/15-backend-sem-ui.md:40-41,57,262-265 | ❌ não iniciado | E192 | D33 |
| P15-b | Duas escalas de nível: a tabela pede 100 XP para o nível 2, o servidor usa 1.000 | pendencias/15-backend-sem-ui.md:68-72 | ❌ não iniciado | E096, E110 | D20 |
| P17 | Combo do dia promete até 3x e paga sempre 1x | pendencias/17-combo-pago-pelo-banco.md:5-15 | ❌ não iniciado | E027 | D02 |
| P17-a | Aplicar no banco o cálculo do combo (3 ações = 1,5x; 5 = 2x) | pendencias/17-combo-pago-pelo-banco.md:17-21 | ❌ não iniciado | E125 | D02 |
| P17-b | Conquistas de combo exigem multiplicador que o banco nunca grava | supabase/migrations/20261243010000_conquista_desbloqueada_no | ❌ não iniciado | E124, E125 | D02 |
| ORD-21 | Fila desatualizada: não lista os itens 15, 16 e 17 | pendencias/_ordem.md:9,16,784 | ⬛ resíduo | E179 |  |
| RN-01 | Regra da economia descreve escrita direta pelo navegador | pendencias/_regras-de-negocio.md:3 | ⬛ resíduo | E179 |  |
| PR-11 | Inventário de funcionalidades não cita as funções de servidor de push, IA… | docs/prod-readiness.md:35 | ⬛ resíduo | E179 |  |
| PR-12 | Conferir a proteção de senha do Supabase Auth | docs/prod-readiness.md:101 | ⚠️ a verificar | E083 |  |
| PR-13 | Documento de prontidão ainda diz incidente e bloqueio abertos | docs/prod-readiness.md:1-14,179-198 | ⬛ resíduo | E179 |  |
| EA-16 | README aponta para PDF inexistente e link de projeto por preencher | ESTADO_ATUAL.md:469-471 | ❌ não iniciado | E178 |  |
| EA-17 | Seis inventários antigos sem aviso de obsoletos | ESTADO_ATUAL.md:463-467 | ❌ não iniciado | E178 |  |
| RESG-04 | Índice da auditoria sem os documentos 10 e 22 e com contagens antigas | docs/estado/README.md:5-22 | ⬛ resíduo | E179 |  |
| G005 | PR #1190: Bumps do dependabot (15) | garimpo/INVENTARIO.md:36 | ⚠️ a verificar | E155 |  |
| MP-09 | Documento ainda diz que oito migrations estão fora da main | docs/auditoria-migrations/MIGRATIONS-PRESAS.md:1-6 | ⬛ resíduo | E179 |  |
| I360-02 | Links "abrir no Gifts" apontam para telas que não existem | docs/contratos/indicadores-360/gifts.md:51 | ❌ não iniciado | E006, E007 |  |
| OBS-I360-01 | Publicar no banco as rotas corrigidas | função viva indicadores_360_gifts | ❌ não iniciado | E007 |  |
| I360-03 | Nenhuma chave de leitura cadastrada para o Promo 360 | docs/contratos/indicadores-360/gifts.md:65 | ❌ não iniciado | E008 | D01 |
| I360-04 | Contrato descreve a porta antiga e diz que não está em produção | docs/contratos/indicadores-360/gifts.md:7-32,61-65 | ⬛ resíduo | E006, E007 |  |
| INC-02 | Rotação pendente do item INC-02 | docs/incidente-migrate-helper.md:96 | ⚠️ a verificar | E076 | D16 |
| INC-03 | Rotação pendente do item INC-03 | docs/incidente-migrate-helper.md:97 | ⚠️ a verificar | E076 | D16 |
| INC-04 | Ajustes dependentes da rotação | docs/incidente-migrate-helper.md:98 | ⚠️ a verificar | E076 | D16 |
| ZAPP-03 | Aviso individual não chega: Zapp não conhece os colaboradores | docs/zapp-aviso-colaboradores.md:105-116,143-144 | ❌ não iniciado | E077 | D17 |
| ZAPP-04 | Consulta de lista do Zapp respondia erro por coluna ausente no banco dele | docs/zapp-aviso-colaboradores.md:42-48,108-116,140-142 | ⚠️ a verificar | E068 |  |
| ZAPP-05 | Grupo de Recursos Humanos com 1 participante | docs/zapp-aviso-colaboradores.md:132 | ⚠️ a verificar | E068 |  |
| ZAPP-06 | Documento ainda diz que faltam dois grupos | docs/zapp-aviso-colaboradores.md:117-121,136-139 | ⬛ resíduo | E179 |  |
| DADOS-01 | Cadastro de colaboradores ainda é massa de teste | docs/plano-dados-reais-colaboradores.md:5-15 | ❌ não iniciado | E077 | D17 |
| DADOS-02 | Quatro passos da troca (desativar, inserir, conferir, religar) | docs/plano-dados-reais-colaboradores.md:27-33 | ❌ não iniciado | E077 | D17 |
| UX-04 | Primeira pesquisa trimestral de usabilidade (SUS) | docs/ux/kpis-navegacao.md:102-110,184 | 🟨 parcial | E146 | D26 |
| UX-05 | Um resgate da loja espera aprovação desde 20/11 | docs/ux/kpis-navegacao.md:150 | ❌ não iniciado | E028 | D03 |
| AG-01 | Guia de funções descreve 16 funções, função apagada e regra antiga de acesso | docs/agentes/edge-functions.md:12,28-62 | ⬛ resíduo | E177 |  |
| AG-02 | Regra de acesso externo cita função apagada | docs/agentes/regras-dominio.md:16 | ⬛ resíduo | E177 |  |
| AG-03 | Guia de CI diz 2 workflows e nenhuma publicação automática | docs/agentes/github-ci.md:59-66 | ⬛ resíduo | E177 |  |
| AG-04 | Varredura de segredos e atualização de segurança desligadas num repositório… | docs/agentes/github-ci.md:41-42,54-55 | ❌ não iniciado | E083 |  |
| AG-05 | Mapa do repositório com contagens e avisos vencidos | docs/agentes/mapa-repo.md:15,27-37 | ⬛ resíduo | E177 |  |
| AG-07 | Variáveis de servidor sem uso no projeto da Vercel | docs/agentes/vercel-deploy.md:58-67 | ⚠️ a verificar | E101 | D24 |
| OBS-AG-01 | Retirar do Vercel o que a conferência mostrar sem uso | docs/agentes/vercel-deploy.md:58-67 | ⚠️ a verificar | E187 | D24 |
| AG-08 | Guia do Vercel diz que funções são publicadas à mão | docs/agentes/vercel-deploy.md:19-21,69-71 | ⬛ resíduo | E177 |  |
| AG-10 | Guia do banco lista 5 migrations como não aplicadas e fase 2 não escrita | docs/agentes/banco.md:101-121 | ⬛ resíduo | E178 |  |
| AG-12 | Guia do contexto diz que o retrato do banco está desligado e que não há ledger | docs/agentes/contexto-autonomo.md:47-60,93,103 | ⬛ resíduo | E178 |  |
| AG-13 | Passo de teste autenticado usa o nome antigo da chave | .github/workflows/ci.yml:224 | ❌ não iniciado | E084 |  |
| CAN-01 | Cópia do canal de envio do Zapp publicada sem ninguém usar | docs/porta-canal.md:7-13 | ⬛ resíduo | E188 | D30 |
| CAN-02 | Documentos chamam a cópia de canal oficial de mensagens | pendencias/_ordem.md:769-771 | ⬛ resíduo | E177 |  |

## Excluídos

Veja [`EXCLUIDOS.md`](EXCLUIDOS.md).
