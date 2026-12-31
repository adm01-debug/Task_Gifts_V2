# Contexto do projeto para agentes de IA

GERADO AUTOMATICAMENTE por scripts/ai-context/gerar.mjs — não editar à mão; será sobrescrito.
Publicado em `docs/contexto/codigo/` na branch `contexto` (gerada, nunca abra PR dela) a cada push em `main` e a cada 10 minutos pelo workflow `contexto.yml`; índice único das três fontes em `docs/contexto/00-INDEX.md`. Gere local com `node scripts/ai-context/gerar.mjs`. Commit-base: `d181fcc9fe4f0e932086f05ca9ebdbac0000afb9` (2026-12-31T23:03:28Z).

## Como usar (leia antes de planejar ou executar qualquer tarefa)
1. **Tela/rota/menu** → `rotas.json` (url/vista/menu → arquivo → hooks → tabelas → edges; `rotas_http_backend` para APIs) e `modulos.json` (módulo inteiro + dependências entre módulos).
2. **Hook/serviço/lógica** → `hooks.json`, `logica.json` (quem usa, o que toca, se tem teste).
3. **Edge function / serverless** → `edge-functions.json` (verify_jwt, tabelas, env, quem chama, órfãs).
4. **Banco** → `banco.json` (colunas, RLS, policies, índices, FKs, triggers, cron jobs, buckets, drift migration×types, uso no código) — visão do código; para o banco vivo use o MCP.
5. **Antes de criar arquivo** → `convencoes.json` (onde ficam as coisas, nomenclatura, alias), `componentes.json` (nomes duplicados, órfãos), `grafo.json` (hubs, ciclos de import) e `grafo-graphify.json` (grafo por AST: comunidades, símbolos mais chamados, comunidade de cada arquivo).
6. **CI/scripts/deploy/env/integrações/permissões/flags** → `ferramentas.json` e `scripts.json`.
7. **Antes de abrir PR** → `testes.json` (o que tem e não tem teste, onde os testes ficam), `baseline.json` (alertas, TODOs, hotspots, últimos commits).
Os JSONs são grandes: filtre com `grep`/`jq` pelo caminho/arquivo/tabela da sua tarefa; não carregue tudo.

## Stack
- linguagens: TypeScript (1978), SQL (525), Markdown (130), JavaScript (28), JSON (19), YAML (12), Shell (6), Python (5)
- linguagem_principal: TypeScript
- framework: React
- backend_http: n/d
- bundler: Vite
- roteador: react-router
- banco: Supabase
- testes: vitest, playwright
- ui: tailwind, radix/shadcn
- estado: react-query
- gerenciador_pacotes: bun
- node: 24
- python: n/d
- deploy: vercel
- monorepo: n/d
- pastas_fonte: src

## Números
| item | qtd |
|---|---|
| arquivos_total | 2726 |
| arquivos_codigo | 2010 |
| linhas_codigo | 338094 |
| rotas | 99 |
| rotas_http_backend | 0 |
| vistas_por_id | 0 |
| itens_menu | 30 |
| modulos | 76 |
| componentes | 551 |
| hooks | 190 |
| edge_functions | 26 |
| tabelas | 262 |
| migrations | 430 |
| cron_jobs | 49 |
| testes | 793 |
| workflows | 8 |
| scripts | 91 |
| docs_md | 130 |

## Onde ficam as coisas
- telas: src/pages (65), src/components (2)
- componentes: src/components (473), src/pages (69), src/contexts (6)
- hooks: src/hooks (163), src/components (20), src/contexts (6)
- servicos_logica: src/lib (141), src/services (121), src/integrations (3)
- testes: co-localizado (*.test) (762), outro (14), co-localizado (__tests__) (7)
- edge_functions: supabase/functions
- migrations: supabase/migrations
- scripts: scripts/db-tests (68), scripts/ci (7), scripts/db-audit (4)
- docs: (raiz) (15), docs (10), .github (1)
- nomenclatura: {"componentes":"PascalCase (89%)","hooks":"use + PascalCase","servicos":"camelCase (100%)","edge_functions":"kebab-case (100%)","tabelas":"snake_case (92%)"}
- instruções para agentes no repo: AGENTS.md, CLAUDE.md

## Módulos (menu → domínio)
| módulo | itens de menu | telas/rotas | arquivos | hooks locais | edges | tabelas |
|---|---|---|---|---|---|---|
| components | 1 | 1 | 85 | 584 | 17 | 198 |
| components/accessibility | 0 | 0 | 6 | 4 | 0 | 0 |
| components/admin | 0 | 0 | 57 | 572 | 16 | 196 |
| components/analytics | 0 | 0 | 5 | 5 | 0 | 1 |
| components/auction | 0 | 0 | 7 | 47 | 2 | 17 |
| components/auth | 0 | 0 | 8 | 17 | 2 | 4 |
| components/bi | 0 | 0 | 5 | 5 | 0 | 0 |
| components/board | 0 | 0 | 6 | 18 | 0 | 3 |
| components/boss | 0 | 0 | 9 | 32 | 1 | 9 |
| components/campaigns | 0 | 0 | 12 | 49 | 3 | 26 |
| components/cards | 0 | 0 | 6 | 15 | 1 | 6 |
| components/dashboard | 0 | 0 | 8 | 183 | 3 | 65 |
| components/effects | 0 | 0 | 5 | 1 | 0 | 0 |
| components/engagement | 0 | 0 | 20 | 20 | 0 | 10 |
| components/luckywheel | 0 | 0 | 7 | 18 | 1 | 10 |
| components/manager | 0 | 0 | 12 | 92 | 4 | 43 |
| components/mobile | 0 | 0 | 16 | 572 | 16 | 196 |
| components/navigation | 0 | 7 | 15 | 572 | 16 | 196 |
| components/onboarding | 0 | 0 | 8 | 30 | 2 | 12 |
| components/prediction | 0 | 0 | 17 | 35 | 3 | 17 |
| components/profile | 0 | 0 | 6 | 48 | 2 | 25 |
| components/quiz | 0 | 0 | 9 | 44 | 3 | 31 |
| components/rbac | 0 | 0 | 10 | 28 | 1 | 7 |
| components/security | 0 | 0 | 16 | 18 | 4 | 14 |
| components/shop-admin | 0 | 0 | 7 | 46 | 3 | 15 |
| components/sidebar | 0 | 0 | 8 | 572 | 16 | 196 |
| components/trails | 0 | 0 | 6 | 45 | 3 | 31 |
| components/ui | 0 | 0 | 63 | 30 | 2 | 13 |
| contexts | 0 | 0 | 7 | 30 | 2 | 12 |
| hooks | 0 | 0 | 163 | 576 | 11 | 173 |
| lib | 0 | 0 | 140 | 572 | 17 | 196 |
| pages | 12 | 65 | 96 | 591 | 17 | 201 |
| services | 0 | 0 | 118 | 8 | 11 | 186 |
| stories | 0 | 0 | 28 | 572 | 16 | 196 |

## Rotas (url → arquivo)
- `/` [tela] → src/pages/Index.tsx
- `/*` [tela] → src/components/navigation/PageTransition.tsx
- `/*` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin` [tela] → src/pages/AdminPanel.tsx (protegida)
- `/admin/api-keys` [tela] → src/pages/ApiKeysAdmin.tsx (protegida)
- `/admin/atributos-demograficos` [tela] → src/pages/DemographicAttributesAdmin.tsx (protegida)
- `/admin/burn-rate` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/chaves-360` [tela] → src/pages/ChavesIndicadores360.tsx
- `/admin/error-budget` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/executive-report` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/incident-metrics` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/liberacoes-de-banco` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/permissions` [tela] → src/pages/PermissionsAdmin.tsx (protegida)
- `/admin/pesos-de-tarefa` [tela] → src/pages/PesosDeTarefa.tsx
- `/admin/postmortems` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/registros-excluidos` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/reliability` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/runbook/:type` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/saude-navegacao` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/security-digests` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/security-runbook` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/telemetria` [tela] → **ARQUIVO NÃO RESOLVIDO** (protegida)
- `/admin/webhooks` [tela] → **ARQUIVO NÃO RESOLVIDO** (protegida)
- `/admin/webhooks/:id` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/webhooks/executive` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin/webhooks/new` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/album` [tela] → src/pages/CardAlbumPage.tsx
- `/analytics` [tela] → src/pages/RealTimeAnalytics.tsx
- `/announcements` [tela] → src/pages/Announcements.tsx
- `/audit` [tela] → src/pages/AuditLogs.tsx
- `/auth` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/bi` [tela] → src/pages/BIDashboard.tsx
- `/bingo` [tela] → src/pages/BingoPage.tsx
- `/campanhas` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/campanhas/:id` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/campanhas/:id/ranking-equipes` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/campanhas/equipes` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/campanhas/historico` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/checkins` [tela] → src/pages/Checkins.tsx
- `/chefao` [tela] → src/pages/BossBattlePage.tsx
- `/clima` [tela] → src/pages/ClimateSurveys.tsx
- `/clima/admin` [tela] → src/pages/ClimateSurveyAdmin.tsx (protegida)
- `/competencias/admin` [tela] → src/pages/CompetenciasAdmin.tsx (protegida)
- `/conquistas` [tela] → src/pages/Achievements.tsx
- `/duelos` [tela] → src/pages/Duels.tsx
- `/engajamento` [tela] → src/pages/ContinuousEngagement.tsx
- `/engajamento/diagnostico` [tela] → src/pages/ClimateDiagnostics.tsx
- `/engajamento/nr1` [tela] → src/pages/Nr1Risks.tsx
- `/engajamento/opinioes` [tela] → src/pages/OpinionChannel.tsx
- `/estatisticas` [tela] → src/pages/PersonalStats.tsx
- `/eventos/:eventId` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/executivo` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/feed` [tela] → src/components/SocialFeed.tsx
- `/feedback` [tela] → src/pages/Feedback.tsx
- `/forgot-password` [tela] → src/components/navigation/PageTransition.tsx
- `/goals` [tela] → src/pages/Goals.tsx
- `/guerra-departamentos` [tela] → src/pages/DepartmentWarPage.tsx
- `/leagues` [tela] → src/pages/Leagues.tsx
- `/leilao` [tela] → src/pages/AuctionsPage.tsx
- `/leilao/admin` [tela] → src/pages/AuctionsAdmin.tsx (protegida)
- `/loja` [tela] → src/pages/Shop.tsx
- `/loja/admin` [tela] → src/pages/ShopAdmin.tsx (protegida)
- `/manager` [tela] → src/pages/ManagerDashboard.tsx
- `/memoria` [tela] → src/pages/MemoryGamePage.tsx
- `/memoria/admin` [tela] → src/pages/MemoryDeckAdminPage.tsx (protegida)
- `/mentoria` [tela] → src/pages/Mentoria.tsx
- `/minhas-missoes` [tela] → src/pages/MinhasMissoes.tsx
- `/minhas-tarefas` [tela] → src/pages/MinhasTarefas.tsx
- `/missoes/admin` [tela] → src/pages/MissoesDepartamentoAdmin.tsx (protegida)
- `/notificacoes` [tela] → src/pages/Notifications.tsx
- `/pdi` [tela] → src/pages/Pdi.tsx
- `/pergunta-do-dia` [tela] → src/pages/DailyWagerPage.tsx
- `/pergunta-do-dia/admin` [tela] → src/pages/WagerQuestionAdminPage.tsx (protegida)
- `/planos-acao` [tela] → src/pages/ActionPlans.tsx
- `/ponto` [tela] → src/pages/Attendance.tsx
- `/previsoes` [tela] → src/pages/PredictionMarketsPage.tsx
- `/previsoes/admin` [tela] → src/pages/PredictionAdminPage.tsx (protegida)
- `/profile` [tela] → src/pages/Profile.tsx
- `/quest-builder` [tela] → src/pages/QuestBuilder.tsx
- `/quiz` [tela] → src/pages/DailyQuiz.tsx
- `/quiz/admin` [tela] → src/pages/QuizAdmin.tsx (protegida)
- `/raspadinha` [tela] → src/pages/ScratchCardPage.tsx
- `/relampago` [tela] → src/pages/LightningQuizPage.tsx
- `/reports` [tela] → src/pages/EngagementReports.tsx
- `/reset-password` [tela] → src/components/navigation/PageTransition.tsx
- `/roleta` [tela] → src/pages/LuckyWheelPage.tsx
- `/roleta/admin` [tela] → src/pages/LuckyWheelAdmin.tsx (protegida)
- `/security` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/security-dashboard` [redirect] → **ARQUIVO NÃO RESOLVIDO**
- `/sequencia` [tela] → src/pages/SequenceGamePage.tsx
- `/sequencia/admin` [tela] → src/pages/SequenceProcedureAdminPage.tsx (protegida)
- `/surveys` [tela] → src/pages/Surveys.tsx
- `/tabuleiro` [tela] → src/pages/BoardTrailPage.tsx
- `/tabuleiro/admin` [tela] → src/pages/BoardTrailAdminPage.tsx (protegida)
- `/torneios` [tela] → src/pages/TournamentsPage.tsx
- `/trails` [tela] → src/pages/LearningTrails.tsx
- `/trails/:id` [tela] → src/pages/TrailDetail.tsx
- `/verificar` [tela] → src/components/navigation/PageTransition.tsx
- `/verificar/:code` [tela] → src/components/navigation/PageTransition.tsx

## Rotas HTTP de backend
- (nenhum)

## Vistas por id (menu/ViewRouter → arquivo)
- (nenhum)

## Edge functions
- `admin-alerts` — tabelas: attendance_records, audit_logs, profiles, shop_purchases, user_certifications, ux_events; chamada por 1 arquivo(s) do front
- `ai-coach` — tabelas: -; chamada por 1 arquivo(s) do front
- `ai-course-builder` — tabelas: ai_course_jobs, learning_trails, quiz_options, quiz_questions, trail_modules, user_roles; chamada por 1 arquivo(s) do front
- `burn-rate-monitor` (verify_jwt=false) — tabelas: security_alerts; chamada por 0 arquivo(s) do front
- `churn-prediction` — tabelas: attendance_records, audit_logs, kudos, profiles, trail_enrollments, user_combos, user_roles; chamada por 1 arquivo(s) do front
- `competency-alerts` — tabelas: attendance_streaks, kudos, module_progress, notifications, profiles, quest_assignments, user_achievements; chamada por 2 arquivo(s) do front
- `detect-new-device` — tabelas: profiles, security_alerts, session_logs; chamada por 1 arquivo(s) do front
- `dispatch-critical-alert` (verify_jwt=false) — tabelas: notifications, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `error-budget-monitor` (verify_jwt=false) — tabelas: security_alerts; chamada por 0 arquivo(s) do front
- `generate-quiz-questions` — tabelas: learning_trails, trail_modules, user_roles; chamada por 1 arquivo(s) do front
- `indicadores-360` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `passkey-auth` (verify_jwt=false) — tabelas: profiles, user_two_factor, webauthn_challenges, webauthn_credentials; chamada por 1 arquivo(s) do front
- `push-device-revoked` — tabelas: push_notification_logs, push_subscriptions; chamada por 1 arquivo(s) do front
- `push-outbox-dispatcher` (verify_jwt=false) — tabelas: push_notification_logs, push_outbox, push_subscriptions; chamada por 0 arquivo(s) do front, por SQL/cron
- `push-public-key` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `reward-approval-review` — tabelas: audit_logs, profiles, purchase_approvals, shop_purchases, user_roles; chamada por 1 arquivo(s) do front
- `security-weekly-digest` (verify_jwt=false) — tabelas: notifications, security_alerts, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `send-campaign-push` — tabelas: push_notification_logs, push_subscriptions, user_roles; chamada por 1 arquivo(s) do front
- `tarefa-eventos` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `trail-recommendations` — tabelas: learning_trails, module_progress, profiles, quest_assignments, team_members, trail_enrollments, user_roles; chamada por 2 arquivo(s) do front
- `verify-ip` — tabelas: ip_access_logs, ip_whitelist; chamada por 1 arquivo(s) do front
- `webhook-dispatcher` — tabelas: webhook_delivery_logs, webhook_subscriptions; chamada por 0 arquivo(s) do front
- `webhook-health-monitor` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `webhook-ping` — tabelas: webhook_subscriptions; chamada por 2 arquivo(s) do front
- `zapp-mensagens` (verify_jwt=false) — tabelas: colaborador_grupo_suprimento, colaboradores_sem_conta, notifications, profiles, team_members, user_roles, zapp_grupos_trabalho, zapp_mensagens; chamada por 1 arquivo(s) do front, por SQL/cron
- `zapp-mensagens-canal` (verify_jwt=false) — tabelas: avatars, contacts, external_channel_routing, external_collaborators, external_groups, external_message_log, external_project_keys, external_projects, message_reactions, messages, profiles, whatsapp_connections, whatsapp_groups; chamada por 0 arquivo(s) do front

## Cron jobs (pg_cron / vercel)
- `api-key-rotation-overdue-weekly` 0 9 * * 1 (20260728210216_01d79f58-57ea-48d9-a859-ef3ddf891190.sql)
- `auto-lock-prediction-markets` */5 * * * * (20260728114514_7f6f6bd8-8c0c-4762-9f48-2e4474ed0b2b.sql)
- `auto-promote-expired-webhook-secrets` 0 3 * * * (20260712200006_664f7c03-75c3-4a12-9b8d-1d6da5c917d2.sql)
- `auto-promote-webhook-secrets` 0 3 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `board-auto-unblock-daily` 0 4 * * * (20260728175346_9062e6fd-34a2-4490-82cd-d4877f2beafd.sql)
- `boss-win-rate-critical-alerts` 0 12 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `check-overdue-postmortems` 0 9 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `check-prediction-markets-health` */15 * * * * (20260728115201_58fcd8a8-c7ad-4a49-863c-74e07cdbc8e5.sql)
- `checkin_reminder_diario` 0 11 * * 1-5 (20261229150000_modelos_de_notificacao_ligados_ao_evento.sql)
- `cleanup-expired-challenges` 0 * * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `cleanup-idempotency-keys` 0 */2 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `cleanup-job-run-details-7d` 30 4 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `cleanup-old-security-logs` 0 3 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `cleanup-query-telemetry` 0 1 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `cleanup-webhook-logs` 0 4 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `climate-survey-reminders` 0 12 * * * (20261224100000_climate_survey_cycle_jobs.sql)
- `close-expired-auctions` */5 * * * * (20260728103701_298e9bca-0b39-4dba-aef0-058a9b24a556.sql)
- `close-expired-campaigns` 30 * * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `close-expired-sales-campaigns` 15 0 * * * (20260723150852_6048cf0f-c3a4-48e7-9f40-e2b293b020b9.sql)
- `coleta-telemetria-queries` 0 */6 * * * (20261283000000_coleta_de_telemetria_de_queries.sql)
- `cron-jobs-parados` 20 */6 * * * (20261231100000_vigia_dos_jobs_do_cron.sql)
- `daily-cleanup-idempotency` 25 3 * * * (20260712115320_24a903a0-f49b-4374-b87b-b0775838c874.sql)
- `daily-cleanup-security-logs-30d` 20 3 * * * (20260712115320_24a903a0-f49b-4374-b87b-b0775838c874.sql)
- `daily-cleanup-security-logs-90d` 15 3 * * * (20260712115320_24a903a0-f49b-4374-b87b-b0775838c874.sql)
- `engagement-reminders` 0 11 * * 1 (20261227140000_engagement_reminder.sql)
- `exec_monthly_report_generation` 0 6 1 * * (20260712222455_cdcbc232-1f35-4c6c-9c2c-0e4bf903e241.sql)
- `exec-monthly-report-generation` 0 6 1 * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `expire-card-trades-daily` 15 3 * * * (20260728121542_4ac8cbd1-0d6d-410d-8734-4fd032804ddc.sql)
- `expire-climate-surveys` */15 * * * * (20261224100000_climate_survey_cycle_jobs.sql)
- `liga-fechamento-semanal` 0 7 * * 1 (20261237070000_fechamento_semanal_de_ligas.sql)
- `lucky-wheel-payout-snapshot` 0 7 * * * (20260727211017_30d9a02a-0c84-4b45-8702-4bab7e71f005.sql)
- `lucky-wheel-window-alerts` 5 6 * * * (20260727213924_1ac322ab-1677-4094-96a8-c1ad0812647f.sql)
- `pdi_due_reminder_diario` 0 12 * * 1-5 (20261229150000_modelos_de_notificacao_ligados_ao_evento.sql)
- `postmortem_overdue_daily_check` 0 9 * * * (20260712222316_d8f7eabc-3e3b-437f-b041-70b9f3b88f9b.sql)
- `pulse-survey-reminders` 0 12 * * * (20261304092000_lembrete_da_pesquisa_rapida.sql)
- `push-outbox-dispatcher` * * * * * → edge push-outbox-dispatcher (20260728112123_ea25bb13-aa3c-4f75-9892-c58e2785e70b.sql)
- `push-outbox-health-snapshot` */15 * * * * (20260728112815_fd49db87-3ae3-448d-b394-dfe7f248adae.sql)
- `refresh-leaderboard-cache` */5 * * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `security-weekly-digest` 0 13 * * 1 → edge security-weekly-digest (20260712212544_f5c57b6a-8da7-4609-9178-803cbf5741f6.sql)
- `sla_breach_weekly_check` 0 8 * * 1 (20260712222009_147eee74-b689-46b7-b92b-d903d1e4754b.sql)
- `sla-breach-weekly-check` 0 8 * * 1 (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `update-certification-statuses` 0 6 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `varredura-brute-force` */15 * * * * (20261261000000_blocklist_aplicada_e_varredura_brute_force.sql)
- `webhook-health-monitor-every-15min` */15 * * * * (20260712194718_bff07c8c-5744-4682-bba1-33f9ca2a1ecb.sql)
- `webhook-sla-daily-check` 0 4 * * * (20260712203117_fac39bdd-c966-4e9e-96f4-feee404f2a82.sql)
- `weekly-analyze` 0 2 * * 0 (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `weekly-challenge-settle` 10 3 * * * (20261270000000_duelo_semanal_no_servidor.sql)
- `weekly-cleanup-expired-challenges` 30 3 * * 0 (20260712115320_24a903a0-f49b-4374-b87b-b0775838c874.sql)
- `zapp-mensagens-pendentes-5min` */5 * * * * → edge zapp-mensagens (20261293000000_cron_zapp_mensagens_pendentes.sql)

## Integrações externas
- SDKs: Sentry, Supabase, react-query, zod
- hosts mais citados: api.deepseek.com, a.png, edge.local, exemplo.test, task-gifts-v2.vercel.app, api.resend.com, app.exemplo.com, evil.com, exemplo.com, fcm.googleapis.com, i.pravatar.cc, p.supabase.co, projeto.exemplo.com, upstash.exemplo.com, www.youtube.com
- webhooks recebidos: burn-rate-monitor, dispatch-critical-alert, error-budget-monitor, indicadores-360, passkey-auth, push-outbox-dispatcher, push-public-key, security-weekly-digest, tarefa-eventos, webhook-health-monitor, zapp-mensagens, zapp-mensagens-canal
- env de integração (só nomes): CRON_SECRET, DEEPSEEK_API_KEY, EVOLUTION_API_FLAVOR, EVOLUTION_API_KEY, EVOLUTION_API_URL, EVOLUTION_INSTANCE_NAME, EVOLUTION_INSTANCE_TOKEN, EXTERNAL_SEND_SECRET, INTERNAL_FUNCTION_SECRET, PROMO_EVENTOS_WEBHOOK_SECRETS, RESEND_API_KEY, SENTRY_DSN, SENTRY_ENV, SLACK_ALERT_WEBHOOK_URL, TAREFA_EVENTOS_WEBHOOK_SECRETS, UPSTASH_REDIS_REST_TOKEN, UPSTASH_REDIS_REST_URL, VITE_SENTRY_DSN, WEBHOOK_HEALTH_MIN_SAMPLE, WEBHOOK_HEALTH_THRESHOLD, WEBHOOK_SECRET, ZAPP_MENSAGENS_CRON_SECRET

## Permissões / papéis
- papéis no código: alert (29), status (23), admin (22), button (17), dialog (15), manager (14), user (11), alertdialog (6), progressbar (6), system (6), assistant (5), group (4), radiogroup (4), combobox (3), employee (3), listbox (3), mentor (3), menu (3), radio (3), tablist (3), tooltip (3), grid (2), img (2), slider (2), tab (2), Cargos (1), banner (1), checkbox (1), contentinfo (1), gridcell (1), link (1), list (1), listitem (1), long (1), menubar (1), menuitem (1), navigation (1), option (1), papel_fantasma (1), presentation (1), region (1), robot (1), role_assigned (1), searchbox (1), separator (1), short (1), super_admin (1), textbox (1)
- enums de papel: app_role: admin|manager|employee
- guards: src/components/IpAccessGuard.tsx, src/components/engagement/diagnostics/AnonymityGuardNotice.tsx, src/components/rbac/AccessControl.tsx, src/components/rbac/ProtectedRoute.tsx, src/contexts/NavigationGuardContext.tsx · rotas protegidas: 20 · públicas: /, /*, /*, /admin/burn-rate, /admin/chaves-360, /admin/error-budget, /admin/executive-report, /admin/incident-metrics, /admin/liberacoes-de-banco, /admin/pesos-de-tarefa, /admin/postmortems, /admin/registros-excluidos, /admin/reliability, /admin/runbook/:type, /admin/security-digests, /admin/security-runbook, /admin/webhooks/:id, /admin/webhooks/executive, /admin/webhooks/new, /album, /analytics, /announcements, /audit, /bi, /bingo, /campanhas, /campanhas/:id, /campanhas/:id/ranking-equipes, /campanhas/equipes, /campanhas/historico, /checkins, /chefao, /clima, /conquistas, /duelos, /engajamento, /engajamento/diagnostico, /engajamento/nr1, /engajamento/opinioes, /estatisticas, /eventos/:eventId, /executivo, /feed, /feedback, /forgot-password, /goals, /guerra-departamentos, /leagues, /leilao, /loja, /manager, /memoria, /mentoria, /minhas-missoes, /minhas-tarefas, /notificacoes, /pdi, /pergunta-do-dia, /planos-acao, /ponto, /previsoes, /profile, /quest-builder, /quiz, /raspadinha, /relampago, /reports, /reset-password, /roleta, /security, /sequencia, /surveys, /tabuleiro, /torneios, /trails, /trails/:id, /verificar, /verificar/:code
- feature flags: ENABLE_ANALYTICS

## Alertas (baseline.json → alertas)
- rotas_sem_arquivo: 25 — ex.: /*, /admin/burn-rate, /admin/error-budget
- componentes_ambiguos: 0
- menu_sem_destino: 17 — ex.: Ações rápidas -> quick-actions, Acompanhe o progresso -> goal-progress, Boas-vindas ao Task Gifts -> welcome
- edges_orfas: 0
- edges_chamadas_sem_pasta: 3 — ex.: evolution-webhook, external-send-message, x
- tabelas_sem_rls: 1 — ex.: lucky_wheel_prizes
- tabelas_usadas_sem_definicao: 12 — ex.: avatars, contacts, external_channel_routing
- tabelas_com_drift_migration_vs_types: 21 — ex.: achievements, atraso_pendente_do_gestor, economy_grants
- rpcs_sem_definicao: 3 — ex.: consume_rate_limit, get_instance_token, resolve_network_policy
- componentes_orfaos: 0
- componentes_com_nome_duplicado: 4 — ex.: LevelUpCelebration, SkeletonGrid, SkeletonList
- scripts_orfaos: 17 — ex.: scripts/db-tests/auditoria-lucky-wheel.sql, scripts/db-tests/esquema-auditoria-ator.sql, scripts/db-tests/esquema-auditoria-lucky-wheel.sql
- env_usadas_nao_declaradas: 4 — ex.: DEV, MODE, NODE_ENV
- ciclos_de_import: 6
- possiveis_segredos_no_codigo: 0

## Grafo de código (graphify)
- 17675 nós · 44554 arestas · 1306 comunidades · grafo do commit `d181fcc9`
- comunidades maiores: lucide-react (401), vitest (361), button.tsx (290), @testing-library/react (210), client.ts (189), AdminPanel.tsx (187), sonner (181), empty-state.tsx (170), routeChunks.ts (162), formatNumber (135), AccessibilityProvider.tsx (135), @tanstack/react-query (131)
- símbolos mais chamados: cn() (src/lib/utils.ts), useAuth() (src/hooks/useAuth.tsx), formatNumber() (src/lib/format.ts), showErrorToast() (src/lib/errorMessages.ts), getErrorMessage() (src/lib/errorMessages.ts), useRBAC() (src/hooks/useRBAC.ts), useIsMobile() (src/hooks/use-mobile.tsx), q() (scripts/supabase_snapshot/snapshot.py), useDepartments() (src/hooks/useDepartments.ts), toast (src/components/ui/sonner.tsx), useProfiles() (src/hooks/useProfiles.ts), useSEO() (src/hooks/useSEO.ts)
- consulta local: `graphify query "<pergunta>"`, `graphify path "<A>" "<B>"`, `graphify explain "<X>"`

## Hotspots (arquivos mais alterados, 90 dias)
- eslint-suppressions.json (20)
- src/pages/Leagues.tsx (20)
- src/pages/Shop.tsx (19)
- src/components/goals/GoalCard.tsx (16)
- src/components/ProfileAvatarSection.tsx (15)
- src/index.css (15)
- src/pages/Goals.tsx (15)
- src/pages/TrailDetail.tsx (15)
- src/components/LeagueCard.tsx (14)
- src/components/lms/ModuleViewer.tsx (13)
- src/pages/Achievements.tsx (13)
- tailwind.config.ts (13)
- src/components/WeeklyChallengeCard.tsx (12)
- src/components/navigation/PageShell.tsx (12)
- src/components/LiveLeaderboard.tsx (11)

## Workflows
- `automation-local.yml` — Automação local (pull_request, push, workflow_dispatch)
- `ci.yml` — CI (pull_request, push)
- `contexto.yml` — Contexto para agentes de IA (de hora em hora) (push, schedule, workflow_dispatch; cron 3 * * * *)
- `db-migrate.yml` — Migrations do banco (workflow_dispatch)
- `deno.yml` — Edge Functions (Deno) (pull_request, push, workflow_dispatch)
- `dependency-review.yml` — Dependency Review (pull_request)
- `deploy-edge-functions.yml` — Deploy Edge Functions (workflow_dispatch, workflow_run)
- `graphify-diario.yml` — Grafo do Graphify (diario) (schedule, workflow_dispatch; cron 17 6 * * *)

## Scripts npm
- `maintenance:doctor`: `sh scripts/maintenance/run.sh doctor --root .`
- `maintenance:check`: `sh scripts/maintenance/run.sh check --root . --ref origin/main`
- `maintenance:heal`: `sh scripts/maintenance/run.sh heal --root . --ref origin/main`
- `test:maintenance`: `node --test scripts/maintenance/maintenance.unit.mjs`
- `dev`: `vite`
- `build`: `node scripts/ci/check-supabase-env.mjs && vite build`
- `build:dev`: `node scripts/ci/check-supabase-env.mjs && vite build --mode development`
- `lint`: `eslint . --max-warnings 0`
- `lint:a11y`: `node scripts/ci/check-botoes-icone.mjs`
- `lint:copy`: `node scripts/ci/check-copy.mjs`
- `typecheck`: `tsc --noEmit -p tsconfig.app.json && tsc --noEmit -p tsconfig.node.json && tsc --noEmit -p tsconfig.tests.json`
- `test:guard-env`: `node --test scripts/ci/check-supabase-env.unit.mjs`
- `test`: `vitest run`
- `test:ci`: `vitest run --coverage --reporter=verbose`
- `test:contracts`: `vitest run supabase/functions`
- `test:edge`: `bunx --bun deno@2 test --allow-env --allow-read --allow-net=deno.land,esm.sh,registry.npmjs.org supabase/functions/_shared`
- `preview`: `vite preview`
- `storybook`: `storybook dev -p 6006`
- `build-storybook`: `storybook build`
- `prepare`: `husky`
- `graph:setup`: `bash scripts/graphify/setup.sh`
- `contexto:codigo`: `node scripts/ai-context/gerar.mjs --out docs/contexto/codigo`
- `contexto:regras`: `python3 scripts/regras_negocio/generate.py --repo . --out docs/contexto/regras --profile regras --index-path docs/contexto/00-INDEX.md --no-pointer`
- `contexto:test`: `node --test scripts/ai-context/gerar.unit.mjs scripts/ci/contexto-indice.unit.mjs scripts/ci/contexto-publicacao.unit.mjs scripts/ci/regras-negocio.unit.mjs scripts/ci/supabase-snapshot.unit.mjs`
- `db:guard`: `node scripts/db-audit/check-migration-drift.mjs --snapshot docs/contexto/supabase`
- `db:guard:test`: `node --test scripts/ci/check-migration-drift.unit.mjs`
- `automation:doctor`: `node scripts/automation.mjs doctor`
- `automation:test`: `node scripts/automation.mjs test`
- `automation:check`: `node scripts/automation.mjs check --ref HEAD`
- `automation:heal`: `node scripts/automation.mjs heal --ref origin/main`
- `automation:nightly`: `node scripts/automation.mjs nightly --ref origin/main`
- `automation:graph`: `node scripts/automation.mjs graph`
- `automation:status`: `node scripts/automation.mjs graph status`
- `automation:install-hooks`: `node scripts/automation.mjs install-hooks`
- `automation:uninstall-hooks`: `node scripts/automation.mjs uninstall-hooks`

## Documentos (raiz e docs/)
- `.github/PULL_REQUEST_TEMPLATE.md` (33 linhas)
- `AGENTS.md` — AGENTS.md — Task Gifts V2 (163 linhas)
- `AUDIT_INVENTORY_CHECKLIST.md` — ✅ Checklist de Inventário Auditável (24 linhas)
- `CLAUDE.md` (2 linhas)
- `DESIGN_SYSTEM_REPORT.md` — 📊 Task Gifts - Relatório Completo do Design System (360 linhas)
- `ENTERPRISE_AUDIT_REPORT.md` — 🏆 Relatório de Auditoria de Software Enterprise (111 linhas)
- `ESTADO_ATUAL.md` — Estado Atual do Sistema — TaskGifts v2 (529 linhas)
- `GAMIFICATION_AUDIT_REPORT.md` — 🎮 Auditoria de Gamificação - Status de Implementação (44 linhas)
- `INVENTARIO_FUNCIONALIDADES.md` — 📋 INVENTÁRIO COMPLETO DE FUNCIONALIDADES E FERRAMENTAS (1074 linhas)
- `PADROES_LAYOUT_UX.md` — 📐 PADRÕES DE LAYOUT/UX - TASK GIFTS (1584 linhas)
- `PENDENCIAS.md` — PENDÊNCIAS (37 linhas)
- `README.md` — Task Gifts V2 — Plataforma de Gamificação Corporativa (87 linhas)
- `RELATORIO_CI.md` — RELATÓRIO CI — Task_Gifts_V2 (79 linhas)
- `SYSTEM_INVENTORY_AUDIT.md` — 📊 Relatório de Auditoria Enterprise & Inventário Minucioso do Sistema (81 linhas)
- `SYSTEM_RELIABILITY_AUDIT.md` — 🛡️ Relatório de Auditoria de Confiabilidade e Robustez (Versão 10/10) (49 linhas)
- `audit_report.md` — 📊 Relatório de Auditoria Enterprise & Inventário Minucioso do Sistema (81 linhas)
- `docs/AUTOMACAO_LOCAL.md` — Automação local — Task_Gifts_V2 (81 linhas)
- `docs/auditoria-branches-261231.md` — Auditoria de branches — 2026-12-31 (70 linhas)
- `docs/auditoria-rpc-2811.md` — Auditoria das RPCs do front contra o banco vivo (82 linhas)
- `docs/fora-bitrix-textos-residuais.md` — Bitrix24 nos textos da interface (fechamento do RB-190) (35 linhas)
- `docs/incidente-migrate-helper.md` — Incidente: `migrate-helper` vaza credenciais administrativas (99 linhas)
- `docs/plano-dados-reais-colaboradores.md` — Trocar a massa de teste pelos colaboradores reais (36 linhas)
- `docs/porta-canal.md` — Porta `zapp-mensagens-canal` (25 linhas)
- `docs/prod-readiness.md` — Prod Readiness — TaskGifts (Task_Gifts_V2) (199 linhas)
- `docs/resgate-limpeza-segredo-20261222.md` — Resgate das fotos do vigia e do Estoki (2026-12-22) (95 linhas)
- `docs/zapp-aviso-colaboradores.md` — Aviso aos colaboradores pelo Zapp Web V2 (148 linhas)
- subpastas de docs/: docs/plano-execucao-2026-12-25 (29), docs/pendencias (23), docs/estado (14), docs/agentes (8), docs/auditoria-design (6), docs/ux (3), docs/contexto (2), docs/planos (2), docs/ECOSSISTEMA-COORDENACAO (1), docs/auditoria-migrations (1), docs/contratos (1), docs/garimpo (1), docs/resgate (1), docs/resgate-bd-docker (1)


## Últimos commits
- 2026-12-31 `d181fcc` fix(banco): desfazer do registro de liberacoes roda em transacao (#1313)
- 2026-12-31 `f878552` feat(admin): resgata registro permanente de liberacoes de banco (ramo esquecido) (#1312)
- 2026-12-31 `8d59231` fix(pesquisas): lembrete, anonimato e aviso de clima no mesmo lote (#1302)
- 2026-12-31 `788ab6e` fix(clima): aviso da pesquisa no celular abre a pesquisa e nao a tela inicial (#1296)
- 2026-12-31 `efeb8d4` security(anonimato): opinioes, pesquisa continua e enps nao mostram mais o autor (#1298)
- 2026-12-31 `fe02dc2` feat(e041): XP mensal e o ganho do mes, datas de Brasilia e painel de quiz do gestor (#1297)
- 2026-12-31 `db77a4d` refactor(e184): pilares do clima saem do servico para a lib e a lib nao importa mais services (#1310)
- 2026-12-31 `9995bae` docs(e183): fecha checklist com CI verde e merge na main (#1306)
- 2026-12-31 `797b986` chore(e182): apaga textos, validadores, formatadores e tipos sem consumo (#1307)
- 2026-12-31 `b1feb41` refactor(lib): E184 parte 2 - tira copias de regra e esquemas sem uso (#1311)
- 2026-12-31 `f62242d` docs(e185): inventarios refletem a E183 (ActiveDuelsCard e useCatalogoDeCompetencias) (#1305)
- 2026-12-31 `60fabce` docs(e185): recontagem de rotas (97) e hooks orfaos (42) com matriz atualizada (#1308)
- 2026-12-31 `b46e72d` docs(e186): fecha checklist com CI verde e merge na main (#1309)
- 2026-12-31 `4fee7d6` fix(e183): nome proprio para o catalogo de competencias e para o cartao de duelos (#1304)
- 2026-12-31 `16f8079` docs(e186): modelo unico das variaveis do servidor e teste contra o codigo (#1303)

## Arquivos deste diretório
- `docs/contexto/codigo/rotas.json`
- `docs/contexto/codigo/modulos.json`
- `docs/contexto/codigo/componentes.json`
- `docs/contexto/codigo/hooks.json`
- `docs/contexto/codigo/edge-functions.json`
- `docs/contexto/codigo/banco.json`
- `docs/contexto/codigo/ferramentas.json`
- `docs/contexto/codigo/scripts.json`
- `docs/contexto/codigo/testes.json`
- `docs/contexto/codigo/logica.json`
- `docs/contexto/codigo/grafo.json`
- `docs/contexto/codigo/grafo-arestas.json`
- `docs/contexto/codigo/convencoes.json`
- `docs/contexto/codigo/grafo-graphify.json`
- `docs/contexto/codigo/baseline.json`
- `docs/contexto/codigo/manifest.json` (commit, data, hashes, erros — único arquivo com data/hora)
