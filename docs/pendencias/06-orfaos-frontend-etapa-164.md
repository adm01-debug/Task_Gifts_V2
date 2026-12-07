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

## Superados — prova de que o conteúdo já vive em outro arquivo

| Arquivo | Versão viva | Prova |
| --- | --- | --- |
| `components/copilot/CopilotAlertCard.tsx` | `components/copilot/CopilotAlertSection.tsx` | o vivo contém `CopilotAlert`, `getAlertStyle`, `getAlertIconColor` **e** as duas variantes (`UrgentAlertCard` = `full`, `CompactAlertCard` = `compact`), consumido por `manager/AICopilotDashboard.tsx:20` |
| `components/admin/metrics/AdminMetricsCharts.tsx` | `components/admin/metrics/MetricsCharts.tsx` | `MetricsCharts` tem as **3 mesmas props** mais `userGrowthData` e `dailyActivityData`; usado em `admin/AdminMetricsDashboard.tsx:139` ← `pages/AdminPanel.tsx:191` |
| `components/analytics/AnalyticsBottomSection.tsx` | `analytics/ActivityByTypeCard.tsx` + `analytics/MostActiveUsersCard.tsx` | as duas cards são a versão granulada do mesmo conteúdo; usadas em `pages/RealTimeAnalytics.tsx:136-137` |
| `components/weekly/WeeklyMetricCards.tsx` | `components/WeeklyPerformanceComparison.tsx` | contém `calculateChange` idêntico e o mesmo cartão ("anterior:"); usado em `dashboard/DashboardRightColumn.tsx:122` e `pages/PersonalStats.tsx:201` |
| `components/admin/telemetry/TelemetryTable.tsx` → `TopOffenders` | `components/admin/telemetry/TopOffendersCard.tsx` | mesma grade e mesmos textos; o vivo usa `CardHeader`/`CardTitle`. A tabela do mesmo arquivo **foi ligada**; só `TopOffenders` ficou sem uso |
| `components/MobilePullToRefresh.tsx` | `components/mobile/PullToRefresh.tsx` | o vivo já é usado em `navigation/PageShell.tsx:224` e `mobile/MobilePageLayout.tsx:175` |

## Pendentes de decisão de produto (não ligar sem o dono)

| Arquivo | Situação |
| --- | --- |
| `components/dashboard/DashboardTabs.tsx` | navegação em abas por `activeTab`. O produto navega por rotas (`Sidebar` + `react-router`); nenhuma página lê `dashboard_active_tab`. Adotar criaria uma segunda navegação concorrente — decisão de arquitetura, não de código |
| `constants/texts.ts` | i18n de dashboard (`DASHBOARD_TEXTS`) sem consumidor, etapa 165. Adotar i18n ou remover o seletor de idioma é decisão de produto |
| `hooks/useViewTransition.ts` | 24 linhas, View Transitions API nativa (`document.startViewTransition` + `flushSync`). Mudaria a transição de **todas** as rotas; sem demanda registrada |
| `utils/formatters.ts` | `formatCurrency` não existe em `lib/format.ts` e não tem consumidor (a Loja formata moeda por conta própria); `formatNumber`/`formatDate` duplicam `lib/format.ts` com assinatura diferente |
| `utils/validators.ts` | `isValidEmail`/`isStrongPassword` duplicam o que `lib/validations.ts` faz com zod |

## Primitivos de UI e stories

Os 5 primitivos de `components/ui/` e as 32 stories apontados no plano foram verificados
depois das ligações acima; nenhum deles bloqueia build, lint ou teste.
