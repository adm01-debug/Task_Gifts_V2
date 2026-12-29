# Órfãos de frontend — etapa 164 do plano de 190 etapas

Levantamento feito com `grep` de import exato (`grep -rn "['\"]@/<caminho>['\"]" src`)
em 07/12/2026. Cada arquivo abaixo tinha **zero** referências fora de `src/test/` e de si
mesmo. O objetivo não era apagar: era decidir, com prova, entre **ligar** (trabalho parcial
de outro agente) ou **registrar como superado** (o autor já substituiu). Nada foi removido.

## Ligados nesta rodada

| Arquivo | Onde estava a duplicata | Prova de equivalência |
| --- | --- | --- |
| `components/social/FeedFilters.tsx` | `pages/SocialFeed.tsx` reimplementava tipos, `activityTypeConfig`, `periodConfig`, os dois `Select` e o `Popover`+`Calendar` | os dois configs eram cópias literais; a página passou a importá-los do componente |
| `components/social/FeedStatsBar.tsx` | `pages/SocialFeed.tsx` tinha os 5 cartões de resumo inline | mesma prop `stats` com as mesmas 5 chaves |
| `components/admin/permissions/PermissionModuleAccordion.tsx` | `components/admin/RolePermissionsManager.tsx:398-497` repetia `ScrollArea`+`Accordion`+`Switch` | mesmas 10 props, mesmos handlers; a versão extraída usa `Badge variant` semântica + ícone (`ui/badge.tsx:38`), ganho de acessibilidade |
| `components/admin/telemetry/TelemetryTable.tsx` | `pages/AdminTelemetria.tsx` tinha a mesma `<table>` inline | mesmas colunas e mesma função `getSeverityBadge`; a versão extraída usa `EmptyState` no vazio |
| `hooks/useMinimoVisivel.ts` | n/a — órfão de verdade | **ligado em 12/12/2026**: `components/rbac/ProtectedRoute.tsx` passou a usar `useMinimoVisivel(authLoading \|\| (precisaDeRBAC && rbacLoading))`; antes o esqueleto montava em 150 ms e sumia em 80 ms quando a sessão estava em cache (pisca-pisca da etapa 70). Não dá para fechar dentro do `IndicadorAtrasado`: ele é fallback de `Suspense` e é desmontado pelo React quando o conteúdo resolve — o hold só funciona no pai que decide montá-lo |

## Superados — prova de que o conteúdo já vive em outro arquivo

| Arquivo | Versão viva | Prova |
| --- | --- | --- |
| `components/copilot/CopilotAlertCard.tsx` | `components/copilot/CopilotAlertSection.tsx` | o vivo contém `CopilotAlert`, `getAlertStyle`, `getAlertIconColor` **e** as duas variantes (`UrgentAlertCard` = `full`, `CompactAlertCard` = `compact`), consumido por `manager/AICopilotDashboard.tsx:20` |
| `components/admin/metrics/AdminMetricsCharts.tsx` | `components/admin/metrics/MetricsCharts.tsx` | `MetricsCharts` tem as **3 mesmas props** mais `userGrowthData` e `dailyActivityData`; usado em `admin/AdminMetricsDashboard.tsx:139` ← `pages/AdminPanel.tsx:191` |
| `components/analytics/AnalyticsBottomSection.tsx` | `analytics/ActivityByTypeCard.tsx` + `analytics/MostActiveUsersCard.tsx` | as duas cards são a versão granulada do mesmo conteúdo; usadas em `pages/RealTimeAnalytics.tsx:136-137` |
| `components/weekly/WeeklyMetricCards.tsx` | `components/WeeklyPerformanceComparison.tsx` | contém `calculateChange` idêntico e o mesmo cartão ("anterior:"); usado em `dashboard/DashboardRightColumn.tsx:122` e `pages/PersonalStats.tsx:201` |
| ~~`components/admin/telemetry/TelemetryTable.tsx` → `TopOffenders`~~ | `components/admin/telemetry/TopOffendersCard.tsx` | mesma grade e mesmos textos; o vivo usa `CardHeader`/`CardTitle`. A tabela do mesmo arquivo continua ligada e a duplicata foi **removida** em 14/12/2026 (PR #852) |
| `components/MobilePullToRefresh.tsx` | `components/mobile/PullToRefresh.tsx` | o vivo já é usado em `navigation/PageShell.tsx:224` e `mobile/MobilePageLayout.tsx:175` |
| ~~`hooks/usePullToRefresh.ts`~~ | `components/mobile/PullToRefresh.tsx` | o componente vivo faz o gesto completo (resistência, haptics, estado de falha com "tentar de novo"). Em 14/12/2026 o hook já **não existe** em `main` (`git show origin/main:src/hooks/usePullToRefresh.ts` → "path does not exist"); não havia o que remover |

## Pendentes de decisão de produto (não ligar sem o dono)

| Arquivo | Situação |
| --- | --- |
| `components/dashboard/DashboardTabs.tsx` | navegação em abas por `activeTab`. O produto navega por rotas (`Sidebar` + `react-router`); nenhuma página lê `dashboard_active_tab`. Adotar criaria uma segunda navegação concorrente — decisão de arquitetura, não de código |
| `constants/texts.ts` | i18n de dashboard (`DASHBOARD_TEXTS`) sem consumidor, etapa 165. Adotar i18n ou remover o seletor de idioma é decisão de produto |
| `hooks/useViewTransition.ts` | 24 linhas, View Transitions API nativa (`document.startViewTransition` + `flushSync`). Mudaria a transição de **todas** as rotas; sem demanda registrada |
| `components/rbac/AccessControl.tsx` | guarda declarativa (`<AccessControl requiredRole=…>`, `<RequirePermission>`) sem nenhuma montagem em `src` e sem teste — `ProtectedRoute` já cobre rotas. Usar como guarda de botão inline exige escolher quais botões esconder por papel (produto), não é decisão de código |
| `components/mobile/MobileHidingHeader.tsx` | esconde o cabeçalho ao rolar; `components/dashboard/DashboardHeader.tsx` já faz o mesmo no painel (hide-on-scroll com `requestAnimationFrame`), e as telas mobile usam `navigation/PageShell.tsx`. Adotar criaria dois cabeçalhos concorrentes — decisão de arquitetura |
| `utils/formatters.ts` | `formatCurrency` não existe em `lib/format.ts` e não tem consumidor (a Loja formata moeda por conta própria); `formatNumber`/`formatDate` duplicam `lib/format.ts` com assinatura diferente |
| `utils/validators.ts` | `isValidEmail`/`isStrongPassword` duplicam o que `lib/validations.ts` faz com zod |

## Decisões tomadas em 2026-12-12 (varredura exaustiva)

O dono autorizou a decisão de engenharia. Os sete itens acima saíram de "pendente"
para "decidido", **sem apagar nenhum arquivo**:

| Arquivo | Decisão | Base medida |
| --- | --- | --- |
| `hooks/useViewTransition.ts` | **Não adotar por ora** — mantido no repo | `App.tsx:248-274` já tem transição de entrada por rota (`PageTransition` + `RotasBase key={location.pathname}`) e a decisão da etapa 53 é explícita no comentário: "sem AnimatePresence/mode='wait'". Trocar a transição global muda a sensação de uso do app inteiro — fica para uma rodada de UI com o dono |
| `components/rbac/AccessControl.tsx` | **Não adotar por ora** — mantido | `rbac/ProtectedRoute.tsx:127` é o único consumidor de `canAccess` em produção (`git grep -c "canAccess(" src` = 4: 1 em `ProtectedRoute`, 3 em teste). Esconder botão por papel é escolha tela a tela, não decisão de código |
| `components/dashboard/DashboardTabs.tsx` | **Removido em 2026-12-11** (não está no disco) | o produto navega por rotas (`Sidebar` + `react-router`); nenhuma página lê `dashboard_active_tab`. Removido com o bug de set-state no inicializador já corrigido e coberto por teste — `docs/estado/02-componentes.md:682` |
| `components/mobile/MobileHidingHeader.tsx` | **Superado** | `dashboard/DashboardHeader.tsx` já faz hide-on-scroll e as telas mobile usam `navigation/PageShell.tsx` |
| `constants/texts.ts` | **Superado** | i18n de dashboard sem consumidor; o app não tem seletor de idioma |
| `utils/formatters.ts` | **Superado** | `formatNumber`/`formatDate` duplicam `lib/format.ts` com assinatura diferente; `formatCurrency` não tem consumidor |
| `utils/validators.ts` | **Superado** | `isValidEmail`/`isStrongPassword` duplicam `lib/validations.ts` (zod) |
| `components/ui/micro-interactions.tsx` | **Mantido como biblioteca** | 12 primitivos prontos; adotar em massa muda a sensação do produto — decisão estética do dono, não pendência técnica |

## Primitivos de UI e stories

`components/ui/` tem 12 arquivos sem nenhum import: `aspect-ratio`, `carousel`,
`context-menu`, `hover-card`, `menubar`, `navigation-menu`, `resizable`, `sidebar`,
`toast`, `toaster`, `icon-button` e `micro-interactions`.

Os dez primeiros são primitivos do shadcn instalados pelo CLI e nunca adotados. Não são
trabalho de agente e não bloqueiam nada; apagá-los não gera valor e quebraria qualquer
adoção futura.

Os dois últimos **são** trabalho de agente. O `icon-button` foi ligado; o
`micro-interactions` segue registrado como pendência:

- `components/ui/icon-button.tsx` — **LIGADO**. 114 `<Button size="icon">` no app; o
  cruzamento por tag (não por arquivo) mostrou **6 botões só-de-ícone sem nome acessível**,
  todos migrados: `MyDevelopmentPlanWidget` (expandir plano, marcar ação), `ActivityComments`
  (excluir comentário), `AICoachDialog` (enviar mensagem) e `ResetPassword` (mostrar/ocultar
  senha, nos dois campos). `ThemeToggle` já tinha `<span class="sr-only">Alternar tema</span>`
  e `ui/sidebar.tsx` é primitivo do shadcn — ambos ficaram como estavam. O `label` agora é
  obrigatório por tipo, então um botão só-de-ícone novo sem nome acessível não compila.
- `components/ui/micro-interactions.tsx` — 472 linhas com 12 primitivos de animação
  (`Ripple`, `PressableButton`, `HeartLike`, `AnimatedNumber`, `FloatingReward`,
  `AnimatedProgress`, `Shakeable`, `BounceIn`, `GlowPulse`, `StaggerContainer`,
  `StaggerItem`). Biblioteca pronta e não adotada; adotar em massa muda a sensação de
  uso do produto inteiro — decisão do dono, não de código.

As 30 stories em `src/**/*.stories.tsx` **não** são órfãs: são consumidas pelo Storybook
(`.storybook/main.ts:4` casa o glob). O plano as listou por engano.

## Permissoes de papel: 4 telas, 2 escritas (2026-12-13)

O cruzamento dos arquivos que tocam `role_permissions` mostrou quatro telas concorrentes.
Elas **não** são duplicatas e nenhuma foi removida:

| Tela | Rota | Papel |
| --- | --- | --- |
| `admin/RolePermissionsManager` | `/admin/permissions` aba 1 | **escreve** — edita o conjunto inteiro e salva com `rbacService.setRolePermissions` (RPC atômica) |
| `admin/PermissionsManager` | `/admin/permissions` aba 2 | **escreve** — mesmo efeito, um switch por vez (ver abaixo) |
| `rbac/PermissionsTab` + `rbac/PermissionMatrixTab` | `AdminPanel` aba `rbac` | **somente leitura** (`rbacService.getPermissions`) — visão por matriz, sem gravação |
| `rbac/RolesTab` / `rbac/UserRolesTab` | `AdminPanel` aba `rbac` | CRUD de papéis e atribuição de papel a usuário (outro dado, não `role_permissions`) |

O que era trabalho parcial de verdade: `PermissionsManager` salvava cada switch com um
`assignPermission`/`removePermission` isolado, sem transação — a RPC atômica criada para o
`RolePermissionsManager` ficava sem uso nessa aba. Agora as duas abas mandam o **conjunto final**
via `rbac_set_role_permissions`, com rollback visual e aviso de erro quando a RPC falha
(`src/test/permissionsManagerToggleRevert.test.tsx`, reescrito para o caminho da RPC).

A consolidação das duas abas numa só é decisão de produto (a aba 2 é mais rápida para
ajustes pontuais; a aba 1 mostra o diff do conjunto inteiro) e não foi feita.

## Componentes sem nenhuma referencia (2026-12-13)

Varredura de **504** arquivos `.ts/.tsx` em `src/components`: 6 nao sao importados por nada.

| Arquivo | Linhas | Veredito |
| --- | --- | --- |
| `ui/daily-challenges.tsx` | 343 | substituido por `components/DailyQuests.tsx` (em uso no dashboard) |
| `ui/weekly-goals-tracker.tsx` | 292 | substituido por `components/WeeklyChallengeCard.tsx` + `components/goals/GoalCard.tsx` (ambos em uso) |
| `ui/team-challenges.tsx` | ~330 | **nao era duplicata**: cobre desafio colaborativo de equipe; `components/TeamChallenges.tsx` so cobre duelos 1x1. Ligado em 2026-12-13 |
| `ui/micro-quest-card.tsx` | ~300 | substituido por `components/manager/QuestsList` / `QuestCard` / `components/DailyQuests.tsx` (em uso) |
| `ui/power-ups.tsx` | ~350 | **LIGADO em 2026-12-13**: aba "Power-Ups" da Loja (`src/components/shop/PowerUpsPanel.tsx`, `src/services/powerUpService.ts`, `src/hooks/usePowerUps.ts`), backend em `supabase/migrations/20261284000000_power_ups_no_servidor.sql` |
| `ui/carousel.tsx` | 224 | boilerplate shadcn/embla, nunca adotado |

`daily-challenges.tsx`, `weekly-goals-tracker.tsx` e `micro-quest-card.tsx` sao prototipos apresentacionais
(so props, sem fetch) superados pelas versoes integradas ? a funcionalidade **vive** nas telas atuais, nada
se perdeu.

Campos que os prototipos exibem e as telas atuais nao exibem foram conferidos um a um contra o banco:

* `timeLeft` — **coberto**: `DailyQuests` calcula `tempoAteViradaDoDia` e mostra o tempo restante em state
  com `setInterval`;
* `difficulty` — existe em `custom_quests.difficulty` (motor do `QuestBuilder`, exibido em
  `/minhas-missoes`), mas **nao** existe em `department_missions`; no bloco de missoes diarias nao ha de
  onde ler, entao nao foi portado;
* `category` e `duration` (`2min`/`5min`) — nenhuma coluna em `public` (`department_missions`,
  `custom_quests` e `mentorship_missions` foram inspecionadas); portar exigiria inventar o dado na tela;
* `coinReward` — **coberto**: `department_missions.coin_reward` e creditado por `claim_mission_reward` e
  passou a aparecer no card do `DailyQuests`; no motor `custom_quests` o campo e `coin_reward`.

**Atualizacao 2026-12-13 ? missoes de departamento.** `department_missions` tinha **0 linhas** e nao havia
`insert` em `src/`: o bloco `DailyQuests` do dashboard caia sempre no `EmptyState`, mesmo com
`claim_mission_reward` creditando XP e moedas no servidor. A tela `/missoes/admin` (papel `admin`,
`src/pages/MissoesDepartamentoAdmin.tsx`) passou a fazer o CRUD via `missionsService`.

Atualizacao 2026-12-13 ? `ui/team-challenges.tsx` foi ligado. Nao precisa de backend novo: o progresso
coletivo sai de `campaign_teams` (recalculado por `recalc_campaign_teams_impl`) e a contribuicao de cada
membro sai de `campaign_participants.progress`. Servico `src/services/teamChallengesService.ts`, hook
`src/hooks/useMyTeamChallenges.ts` e painel `src/components/dashboard/TeamChallengesPanel.tsx`, renderizado
no `DashboardLeftColumn` (invisivel quando nao ha campanha ativa com equipe).

**Atualizacao 2026-12-13 — `power-ups.tsx` foi ligado.** Na varredura de orfaos ele era o unico caso
de funcionalidade sem lastro: uma loja de multiplicadores de XP com duracao e custo em moedas sem
nenhuma tabela nem RPC por tras. O motor agora existe (`20261284000000_power_ups_no_servidor.sql`):

* `power_ups` = catalogo (slug, nome, icone, multiplicador, duracao, custo, cor);
* `user_power_ups` = ativacoes, uma por usuario por vez, checada sob `pg_advisory_xact_lock`;
* `activate_power_up(_slug)` debita `profiles.coins` e cria a ativacao na mesma transacao —
  recusa com `ja existe power-up ativo`, `moedas insuficientes` e `power-up indisponivel`;
* `my_active_power_up()` devolve o power-up vigente com os segundos restantes;
* `economy_credit` passou a usar o **maior** entre o combo do dia e o power-up ativo, sem empilhar:
  o teto do bonus continua `LEAST(bonus, 1x base)`, entao ninguem passa a receber XP acima do limite
  que ja existia.

A aba "Power-Ups" da Loja (`?aba=powerups`) renderiza o componente original com dados reais; o
`ActivePowerUpBanner` aparece quando ha power-up vigente. Testes: `src/test/powerUpsService.test.ts`
e `src/test/powerUpsPanel.test.tsx`.

`carousel.tsx` e boilerplate; inofensivo. Nenhum arquivo foi apagado (zero churn).

Confirmacao de backend (estado de 2026-12-13, antes da implementacao): busca por tabela/RPC com
`power`, `team_challenge`, `daily_challenge` ou `weekly_goal` em `public` devolvia 0 objetos. Hoje
`power_ups` e `user_power_ups` existem; `team_challenge`/`daily_challenge`/`weekly_goal` continuam
sem tabela.

### Varredura ampla de `src/` (1641 arquivos)

Import estatico cruzado em todo `src/`: 23 arquivos sem importador. Classificacao:

| Grupo | Arquivos | Situacao |
| --- | --- | --- |
| Rotas carregadas por nome | `pages/SalesCampaigns`, `pages/SalesCampaignDetail`, `pages/WebhookSubscriptionDetail` | **falso orfao** ? `App.tsx:51` monta `import(\`./pages/${pagina}.tsx\`)` por string; as rotas `/campanhas`, `/campanhas/:id` e `/admin/webhooks/:id` existem em `App.tsx:346,349,344` |
| Boilerplate shadcn | `ui/aspect-ratio`, `ui/carousel`, `ui/context-menu`, `ui/hover-card`, `ui/menubar`, `ui/navigation-menu`, `ui/sidebar`, `ui/toast` | inofensivo |
| Prototipos de gamificacao | os 5 da secao anterior | 4 superados; `power-ups` ligado na Loja; `team-challenges` pendente com backend parcial (`campaign_teams`) |
| Scaffold de template | `utils/formatters.ts`, `utils/validators.ts`, `constants/texts.ts` | nunca adotado |
| Barrels | `components/security/index.ts`, `components/shop-admin/index.ts` | conveniencia; todos os componentes que reexportam tem importador direto |
| Infra de teste | `test/setup.ts`, `test/stubs/pwaRegister.ts` | carregados por `vitest.config`, nao por import |

`utils/formatters.ts` e `utils/validators.ts` sao duplicatas de coisas que existem em uso:
`formatRelativeTime` vive tambem em `src/hooks/useI18n.ts:83` (com traducao) e a senha e validada
por `strongPasswordSchema` em `src/lib/validations.ts:78` ? o schema ativo e **mais rigoroso** que
`isStrongPassword` (8 chars + letra + numero). Nada a portar.

`constants/texts.ts` tem uma tagline de template (`"Melhor que o Figma"`) que nunca chegou a tela ?

### Mutações do `usePermissions` sem consumidor

`src/hooks/usePermissions.ts:34-59` expoe `assignPermission`, `removePermission` e `assignRole`, que
escrevem direto em `role_permissions` / `user_roles`. Nenhum dos 4 consumidores do hook usa essas
mutacoes (todos usam so leitura e `getRolePermissions`). A escrita real de RBAC passa por
`rbac_set_role_permissions` / `rbac_set_user_roles`. As tres funcoes ficam como porta lateral dormente:
hoje **nao** sao brecha (as policies exigem `has_role(auth.uid(),'admin')`), mas sao uma segunda via de
escrita que um ajuste de tela futuro pode reativar sem revisao. Mantidas e registradas; remover muda a
API publica do hook sem ganho de seguranca imediato.

## Menc?es honrosas de Admin/BI: veredito (2026-12-13)

As tr?s suspeitas levantadas na auditoria de Admin/BI foram conferidas no c?digo. **Nenhuma
? bug hoje** e nenhuma altera??o foi necess?ria:

| Suspeita | Evid?ncia | Situa??o |
| --- | --- | --- |
| Allowlist de edge functions derrubaria `AdminAlertsPanel` e "Analisar com IA" | `useAdminAlerts.ts:17` chama `invokeEdgeSafe("admin-alerts")` e `purchaseGovernanceService.ts:84` chama `"reward-approval-review"`; os dois nomes est?o em `.env.example:31` (`VITE_DEPLOYED_EDGE_FUNCTIONS`) | resolvido ? as 11 fun??es que o front chama via `invokeEdgeSafe` est?o todas na allowlist de exemplo |
| Cores HSL/hex sem round-trip em `OrganizationSettings` | `OrganizationSettings.tsx:15` importa `toHexColor`/`hexToHslString`; `:67-69` converte o que vem do banco para hex antes do `<input type="color">`; `:95-97` grava de volta em HSL; `colorContrast.ts:97-103` aceita `"H S% L%"` e hex | resolvido ? o banco guarda HSL e a tela nunca perde a cor |
| 4 UIs concorrentes de permiss?es de papel | tabela acima; as duas abas de `/admin/permissions` j? usam a RPC at?mica, as outras duas s?o leitura/CRUD de outro dado | n?o ? duplicata; consolida??o ? decis?o de produto |

Resta uma observa??o de risco, n?o de bug: a allowlist ? **compilada no bundle** a partir de
`VITE_DEPLOYED_EDGE_FUNCTIONS`. Se a vari?vel de produ??o ficar sem alguma fun??o que existe em
`supabase/functions` (`burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`,
`push-outbox-dispatcher`, `security-weekly-digest`, `webhook-health-monitor` n?o est?o no exemplo),
o bot?o correspondente aparece desabilitado sem erro. Nenhuma tela do front chama essas seis hoje,
ent?o o efeito pr?tico ? nulo.

## Motores puros de `src/lib`: veredito (2026-12-29)

A varredura de importacoes apontou 7 modulos de `src/lib` sem consumidor de runtime — so os testes
`*.simulation.test.ts` os importam. Conferidos um a um contra o SQL: **nenhum e orfao a ligar**. Sao
espelhos deterministicos de regras que ja rodam no banco, mantidos para que a decisao seja testada no CI
sem subir Postgres. Qualquer divergencia entre o espelho e o SQL e bug de entrega.

| Modulo | Espelha no banco | Veredito |
| --- | --- | --- |
| `warAutoHooks.ts` | `ingest_war_event` + 6 triggers de `20260727231914_e85bd74f-…sql` | completo |
| `bossAlerts.ts` | `boss_phase_alert_hook()` + `trg_boss_phase_alert` (`20260728131404_…sql`) | completo |
| `bossAutoHooks.ts` | `trg_boss_damage_task_scores`, `…_trail_enrollments`, `…_attendance_streaks` | completo |
| `auctionEngine.ts` | RPCs `place_auction_bid` / `settle_auction` | completo |
| `campaignTeamSplitRevert.ts` | RPC `revert_campaign_team_split` | completo |
| `cardPackNotifications.ts` | trigger `trg_card_pack_notify` | completo |
| `pushOutbox.ts` | `claim_push_outbox` + Edge Function `push-outbox-dispatcher` | completo |

Ligar qualquer um deles na UI seria duplicar a regra: o banco ja e a fonte da verdade e o push sai pelo
`enqueue_push`. O papel deles e travar a regressao no CI — e e o que fazem hoje.
