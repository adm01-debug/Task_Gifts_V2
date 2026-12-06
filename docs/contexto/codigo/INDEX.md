# Contexto do projeto para agentes de IA

GERADO AUTOMATICAMENTE por scripts/ai-context/gerar.mjs — não editar à mão; será sobrescrito.
Publicado em `docs/contexto/codigo/` na branch `contexto` (gerada, nunca abra PR dela) a cada push em `main` e a cada 10 minutos pelo workflow `contexto.yml`; índice único das três fontes em `docs/contexto/00-INDEX.md`. Gere local com `node scripts/ai-context/gerar.mjs`. Commit-base: `45f0aa44ea129556eff345293d443469ffcef0bd` (2026-12-06T00:28:26-03:00).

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
- linguagens: TypeScript (1432), SQL (341), Markdown (63), JavaScript (28), JSON (15), YAML (10), Shell (6), Python (5)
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
- node: n/d
- python: n/d
- deploy: vercel
- monorepo: n/d
- pastas_fonte: src

## Números
| item | qtd |
|---|---|
| arquivos_total | 1919 |
| arquivos_codigo | 1464 |
| linhas_codigo | 268032 |
| rotas | 90 |
| rotas_http_backend | 0 |
| vistas_por_id | 0 |
| itens_menu | 30 |
| modulos | 74 |
| componentes | 550 |
| hooks | 169 |
| edge_functions | 22 |
| tabelas | 241 |
| migrations | 329 |
| cron_jobs | 41 |
| testes | 374 |
| workflows | 7 |
| scripts | 33 |
| docs_md | 63 |

## Onde ficam as coisas
- telas: src/components (1), src/pages (1)
- componentes: src/components (453), src/pages (88), src/contexts (6)
- hooks: src/hooks (140), src/components (23), src/contexts (6)
- servicos_logica: src/lib (136), src/services (101), src/integrations (3)
- testes: co-localizado (*.test) (353), outro (14), tests/ (3)
- edge_functions: supabase/functions
- migrations: supabase/migrations
- scripts: scripts/db-tests (10), scripts/ci (6), scripts/db-audit (4)
- docs: (raiz) (15), docs (4), .github (1)
- nomenclatura: {"componentes":"PascalCase (88%)","hooks":"use + PascalCase","servicos":"camelCase (100%)","edge_functions":"kebab-case (100%)","tabelas":"snake_case (91%)"}
- instruções para agentes no repo: AGENTS.md, CLAUDE.md

## Módulos (menu → domínio)
| módulo | itens de menu | telas/rotas | arquivos | hooks locais | edges | tabelas |
|---|---|---|---|---|---|---|
| components | 0 | 0 | 84 | 533 | 15 | 179 |
| components/accessibility | 0 | 0 | 6 | 4 | 0 | 0 |
| components/admin | 0 | 0 | 48 | 511 | 14 | 177 |
| components/analytics | 0 | 0 | 5 | 4 | 0 | 0 |
| components/auction | 0 | 0 | 7 | 45 | 2 | 12 |
| components/auth | 0 | 0 | 7 | 12 | 2 | 5 |
| components/bi | 0 | 0 | 5 | 5 | 0 | 0 |
| components/board | 0 | 0 | 6 | 18 | 0 | 3 |
| components/boss | 0 | 0 | 9 | 32 | 1 | 10 |
| components/campaigns | 0 | 0 | 11 | 47 | 3 | 21 |
| components/cards | 0 | 0 | 6 | 15 | 1 | 6 |
| components/dashboard | 0 | 0 | 7 | 161 | 3 | 57 |
| components/effects | 0 | 0 | 8 | 1 | 0 | 0 |
| components/engagement | 0 | 0 | 19 | 16 | 0 | 8 |
| components/luckywheel | 0 | 0 | 7 | 18 | 1 | 10 |
| components/manager | 0 | 0 | 10 | 59 | 4 | 34 |
| components/mobile | 0 | 0 | 16 | 511 | 14 | 177 |
| components/navigation | 13 | 88 | 11 | 511 | 14 | 177 |
| components/onboarding | 0 | 0 | 6 | 15 | 1 | 3 |
| components/prediction | 0 | 0 | 17 | 35 | 3 | 14 |
| components/quiz | 0 | 0 | 9 | 42 | 3 | 24 |
| components/rbac | 0 | 0 | 9 | 25 | 1 | 7 |
| components/security | 0 | 0 | 16 | 18 | 4 | 15 |
| components/shop-admin | 0 | 0 | 7 | 39 | 3 | 10 |
| components/sidebar | 0 | 0 | 8 | 511 | 14 | 177 |
| components/trails | 0 | 0 | 5 | 29 | 3 | 21 |
| components/ui | 0 | 0 | 69 | 14 | 0 | 0 |
| contexts | 0 | 0 | 6 | 16 | 0 | 0 |
| hooks | 0 | 0 | 140 | 524 | 10 | 161 |
| lib | 0 | 0 | 136 | 511 | 14 | 177 |
| pages | 0 | 1 | 88 | 539 | 15 | 180 |
| services | 0 | 0 | 98 | 8 | 9 | 165 |
| stories | 0 | 0 | 30 | 511 | 14 | 177 |

## Rotas (url → arquivo)
- `/` [tela] → src/pages/Index.tsx (protegida)
- `/*` [tela] → src/components/navigation/PageTransition.tsx
- `/*` [tela] → **ARQUIVO NÃO RESOLVIDO**
- `/admin` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/api-keys` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/atributos-demograficos` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/burn-rate` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/error-budget` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/executive-report` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/incident-metrics` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/permissions` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/postmortems` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/reliability` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/runbook/:type` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/security-digests` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/security-runbook` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/telemetria` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/webhooks` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/webhooks/:id` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/webhooks/executive` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/admin/webhooks/new` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/album` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/analytics` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/announcements` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/audit` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/auth` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/bi` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/bingo` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/campanhas` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/campanhas/:id` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/campanhas/:id/ranking-equipes` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/campanhas/equipes` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/campanhas/historico` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/checkins` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/chefao` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/clima` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/clima/admin` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/conquistas` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/duelos` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/engajamento` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/engajamento/diagnostico` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/engajamento/nr1` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/engajamento/opinioes` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/estatisticas` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/eventos/:eventId` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/executivo` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/feed` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/feedback` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/forgot-password` [tela] → src/components/navigation/PageTransition.tsx
- `/goals` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/guerra-departamentos` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/leagues` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/leilao` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/leilao/admin` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/loja` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/loja/admin` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/manager` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/memoria` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/memoria/admin` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/mentoria` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/notificacoes` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/pdi` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/pergunta-do-dia` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/pergunta-do-dia/admin` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/planos-acao` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/ponto` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/previsoes` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/previsoes/admin` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/profile` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/quest-builder` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/quiz` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/quiz/admin` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/raspadinha` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/relampago` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/reports` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/reset-password` [tela] → src/components/navigation/PageTransition.tsx
- `/roleta` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/roleta/admin` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/security` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/security-dashboard` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/sequencia` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/sequencia/admin` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/surveys` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/tabuleiro` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/tabuleiro/admin` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/torneios` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/trails` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/trails/:id` [tela] → src/components/navigation/PageTransition.tsx (protegida)
- `/verificar` [tela] → src/components/navigation/PageTransition.tsx
- `/verificar/:code` [tela] → src/components/navigation/PageTransition.tsx

## Rotas HTTP de backend
- (nenhum)

## Vistas por id (menu/ViewRouter → arquivo)
- (nenhum)

## Edge functions
- `admin-alerts` — tabelas: attendance_records, audit_logs, profiles, shop_purchases, user_certifications; chamada por 1 arquivo(s) do front
- `ai-coach` — tabelas: -; chamada por 1 arquivo(s) do front
- `ai-course-builder` — tabelas: ai_course_jobs, learning_trails, quiz_options, quiz_questions, trail_modules; chamada por 1 arquivo(s) do front
- `burn-rate-monitor` (verify_jwt=false) — tabelas: security_alerts; chamada por 0 arquivo(s) do front
- `churn-prediction` — tabelas: attendance_records, audit_logs, kudos, profiles, trail_enrollments, user_combos, user_roles; chamada por 1 arquivo(s) do front
- `competency-alerts` — tabelas: attendance_streaks, kudos, module_progress, notifications, profiles, quest_assignments, user_achievements; chamada por 2 arquivo(s) do front
- `detect-new-device` — tabelas: profiles, security_alerts; chamada por 1 arquivo(s) do front
- `dispatch-critical-alert` (verify_jwt=false) — tabelas: notifications, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `error-budget-monitor` (verify_jwt=false) — tabelas: security_alerts; chamada por 0 arquivo(s) do front
- `generate-quiz-questions` — tabelas: learning_trails, trail_modules; chamada por 1 arquivo(s) do front
- `passkey-auth` (verify_jwt=false) — tabelas: profiles, user_two_factor, webauthn_challenges, webauthn_credentials; chamada por 1 arquivo(s) do front
- `push-device-revoked` — tabelas: push_notification_logs, push_subscriptions; chamada por 1 arquivo(s) do front
- `push-outbox-dispatcher` (verify_jwt=false) — tabelas: push_notification_logs, push_outbox, push_subscriptions; chamada por 0 arquivo(s) do front, por SQL/cron
- `push-public-key` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `reward-approval-review` — tabelas: audit_logs, profiles, purchase_approvals, shop_purchases, user_roles; chamada por 1 arquivo(s) do front
- `security-weekly-digest` (verify_jwt=false) — tabelas: notifications, security_alerts, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `send-campaign-push` — tabelas: push_notification_logs, push_subscriptions; chamada por 1 arquivo(s) do front
- `trail-recommendations` — tabelas: learning_trails, module_progress, profiles, quest_assignments, team_members, trail_enrollments, user_roles; chamada por 2 arquivo(s) do front
- `verify-ip` — tabelas: ip_access_logs, ip_whitelist; chamada por 2 arquivo(s) do front
- `webhook-dispatcher` — tabelas: webhook_delivery_logs, webhook_subscriptions; chamada por 0 arquivo(s) do front
- `webhook-health-monitor` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `webhook-ping` — tabelas: webhook_subscriptions; chamada por 2 arquivo(s) do front

## Cron jobs (pg_cron / vercel)
- `api-key-rotation-overdue-weekly` 0 9 * * 1 (20260728210216_01d79f58-57ea-48d9-a859-ef3ddf891190.sql)
- `auto-lock-prediction-markets` */5 * * * * (20260728114514_7f6f6bd8-8c0c-4762-9f48-2e4474ed0b2b.sql)
- `auto-promote-expired-webhook-secrets` 0 3 * * * (20260712200006_664f7c03-75c3-4a12-9b8d-1d6da5c917d2.sql)
- `auto-promote-webhook-secrets` 0 3 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `board-auto-unblock-daily` 0 4 * * * (20260728175346_9062e6fd-34a2-4490-82cd-d4877f2beafd.sql)
- `boss-win-rate-critical-alerts` 0 12 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `check-overdue-postmortems` 0 9 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `check-prediction-markets-health` */15 * * * * (20260728115201_58fcd8a8-c7ad-4a49-863c-74e07cdbc8e5.sql)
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
- `cron-jobs-parados` 20 */6 * * * (20261231100000_vigia_dos_jobs_do_cron.sql)
- `daily-cleanup-idempotency` 25 3 * * * (20260712115320_24a903a0-f49b-4374-b87b-b0775838c874.sql)
- `daily-cleanup-security-logs-30d` 20 3 * * * (20260712115320_24a903a0-f49b-4374-b87b-b0775838c874.sql)
- `daily-cleanup-security-logs-90d` 15 3 * * * (20260712115320_24a903a0-f49b-4374-b87b-b0775838c874.sql)
- `engagement-reminders` 0 11 * * 1 (20261227140000_engagement_reminder.sql)
- `exec_monthly_report_generation` 0 6 1 * * (20260712222455_cdcbc232-1f35-4c6c-9c2c-0e4bf903e241.sql)
- `exec-monthly-report-generation` 0 6 1 * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `expire-card-trades-daily` 15 3 * * * (20260728121542_4ac8cbd1-0d6d-410d-8734-4fd032804ddc.sql)
- `expire-climate-surveys` */15 * * * * (20261224100000_climate_survey_cycle_jobs.sql)
- `lucky-wheel-payout-snapshot` 0 7 * * * (20260727211017_30d9a02a-0c84-4b45-8702-4bab7e71f005.sql)
- `lucky-wheel-window-alerts` 5 6 * * * (20260727213924_1ac322ab-1677-4094-96a8-c1ad0812647f.sql)
- `postmortem_overdue_daily_check` 0 9 * * * (20260712222316_d8f7eabc-3e3b-437f-b041-70b9f3b88f9b.sql)
- `push-outbox-dispatcher` * * * * * → edge push-outbox-dispatcher (20260728112123_ea25bb13-aa3c-4f75-9892-c58e2785e70b.sql)
- `push-outbox-health-snapshot` */15 * * * * (20260728112815_fd49db87-3ae3-448d-b394-dfe7f248adae.sql)
- `refresh-leaderboard-cache` */5 * * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `security-weekly-digest` 0 13 * * 1 → edge security-weekly-digest (20260712212544_f5c57b6a-8da7-4609-9178-803cbf5741f6.sql)
- `sla_breach_weekly_check` 0 8 * * 1 (20260712222009_147eee74-b689-46b7-b92b-d903d1e4754b.sql)
- `sla-breach-weekly-check` 0 8 * * 1 (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `update-certification-statuses` 0 6 * * * (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `webhook-health-monitor-every-15min` */15 * * * * (20260712194718_bff07c8c-5744-4682-bba1-33f9ca2a1ecb.sql)
- `webhook-sla-daily-check` 0 4 * * * (20260712203117_fac39bdd-c966-4e9e-96f4-feee404f2a82.sql)
- `weekly-analyze` 0 2 * * 0 (20261228120000_cron_jobs_e_leaderboard_cache.sql)
- `weekly-cleanup-expired-challenges` 30 3 * * 0 (20260712115320_24a903a0-f49b-4374-b87b-b0775838c874.sql)

## Integrações externas
- SDKs: Sentry, Supabase, react-query, zod
- hosts mais citados: openrouter.ai, edge.local, task-gifts-v2.vercel.app, app.exemplo.com, evil.com, exemplo.com, fcm.googleapis.com, i.pravatar.cc, www.youtube.com, a.b.exemplo.com, a.com, api.example.test, api.pwnedpasswords.com, api.resend.com, api.supabase.com
- webhooks recebidos: burn-rate-monitor, dispatch-critical-alert, error-budget-monitor, passkey-auth, push-outbox-dispatcher, push-public-key, security-weekly-digest, webhook-health-monitor
- env de integração (só nomes): CRON_SECRET, INTERNAL_FUNCTION_SECRET, OPENROUTER_API_KEY, RESEND_API_KEY, SENTRY_DSN, SENTRY_ENV, SLACK_ALERT_WEBHOOK_URL, UPSTASH_REDIS_REST_TOKEN, UPSTASH_REDIS_REST_URL, VITE_BITRIX_WEBHOOK_URL, VITE_SENTRY_DSN, WEBHOOK_HEALTH_MIN_SAMPLE, WEBHOOK_HEALTH_THRESHOLD

## Permissões / papéis
- papéis no código: alert (26), status (19), admin (16), dialog (10), user (9), button (8), manager (8), progressbar (6), system (6), alertdialog (4), assistant (3), group (3), grid (2), mentor (2), radio (2), radiogroup (2), region (2), slider (2), tab (2), tooltip (2), Cargos (1), banner (1), combobox (1), contentinfo (1), employee (1), gridcell (1), img (1), link (1), list (1), listitem (1), long (1), menu (1), menuitem (1), navigation (1), presentation (1), robot (1), role_assigned (1), searchbox (1), separator (1), short (1), tablist (1), textbox (1)
- enums de papel: app_role: admin|manager|employee
- guards: src/components/IpAccessGuard.tsx, src/components/engagement/diagnostics/AnonymityGuardNotice.tsx, src/components/rbac/AccessControl.tsx, src/components/rbac/ProtectedRoute.tsx, src/contexts/NavigationGuardContext.tsx · rotas protegidas: 84 · públicas: /*, /*, /forgot-password, /reset-password, /verificar, /verificar/:code
- feature flags: ENABLE_ANALYTICS

## Alertas (baseline.json → alertas)
- rotas_sem_arquivo: 1 — ex.: /*
- componentes_ambiguos: 0
- menu_sem_destino: 17 — ex.: Ações rápidas -> quick-actions, Acompanhe o progresso -> goal-progress, Bem-vindo ao Dashboard! 🎉 -> welcome
- edges_orfas: 0
- edges_chamadas_sem_pasta: 0
- tabelas_sem_rls: 1 — ex.: lucky_wheel_prizes
- tabelas_usadas_sem_definicao: 0
- tabelas_com_drift_migration_vs_types: 13 — ex.: achievements, engagement_factors, external_api_keys
- rpcs_sem_definicao: 0
- componentes_orfaos: 20 — ex.: src/components/admin/metrics/AdminMetricsCharts.tsx, src/components/admin/permissions/PermissionModuleAccordion.tsx, src/components/admin/telemetry/TelemetryTable.tsx
- componentes_com_nome_duplicado: 6 — ex.: CopilotAlert, LevelUpCelebration, SidebarFooter
- scripts_orfaos: 2 — ex.: scripts/db-tests/esquema-ponto-no-servidor.sql, scripts/db-tests/ponto-no-servidor.sql
- env_usadas_nao_declaradas: 6 — ex.: DEV, MODE, NODE_ENV
- ciclos_de_import: 3
- possiveis_segredos_no_codigo: 0

## Grafo de código (graphify)
- 13066 nós · 34897 arestas · 941 comunidades · grafo do commit `45f0aa44`
- comunidades maiores: button.tsx (339), lucide-react (322), framer-motion (200), react (188), vitest (163), empty-state.tsx (151), cn (122), ref_node_fs (111), client.ts (107), @tanstack/react-query (99), App.tsx (94), MobileBottomNav.tsx (89)
- símbolos mais chamados: cn() (src/lib/utils.ts), useAuth() (src/hooks/useAuth.tsx), useRBAC() (src/hooks/useRBAC.ts), formatNumber() (src/lib/format.ts), useIsMobile() (src/hooks/use-mobile.tsx), q() (scripts/supabase_snapshot/snapshot.py), useDepartments() (src/hooks/useDepartments.ts), toast (src/components/ui/sonner.tsx), useProfiles() (src/hooks/useProfiles.ts), useSEO() (src/hooks/useSEO.ts), .collect() (scripts/supabase_snapshot/test_snapshot.py), useSoundEffects() (src/hooks/useSoundEffects.tsx)
- consulta local: `graphify query "<pergunta>"`, `graphify path "<A>" "<B>"`, `graphify explain "<X>"`

## Hotspots (arquivos mais alterados, 90 dias)
- scripts/db-audit/consultas.sql (37)
- src/App.tsx (28)
- src/pages/Shop.tsx (28)
- src/components/mobile/MobileBottomNav.tsx (20)
- src/components/navigation/PageShell.tsx (20)
- src/components/MobileDrawer.tsx (15)
- src/index.css (15)
- src/pages/QuestBuilder.tsx (15)
- src/pages/Profile.tsx (14)
- src/components/GlobalSearch.tsx (13)
- src/pages/Checkins.tsx (13)
- src/pages/TrailDetail.tsx (13)
- src/components/shop/PurchaseHistory.tsx (11)
- src/components/shop/RewardCard.tsx (11)
- src/pages/Index.tsx (11)

## Workflows
- `automation-local.yml` — Automação local (pull_request, push, workflow_dispatch)
- `ci.yml` — CI (pull_request, push)
- `contexto.yml` — Contexto para agentes de IA (10 min) (push, schedule, workflow_dispatch; cron 3 * * * *)
- `db-migrate.yml` — Migrations do banco (workflow_dispatch)
- `deno.yml` — Edge Functions (Deno) (pull_request, push, workflow_dispatch)
- `dependency-review.yml` — Dependency Review (pull_request)
- `deploy-edge-functions.yml` — Deploy Edge Functions (push, workflow_dispatch)

## Scripts npm
- `maintenance:doctor`: `sh scripts/maintenance/run.sh doctor --root .`
- `maintenance:check`: `sh scripts/maintenance/run.sh check --root . --ref origin/main`
- `maintenance:heal`: `sh scripts/maintenance/run.sh heal --root . --ref origin/main`
- `test:maintenance`: `node --test scripts/maintenance/maintenance.unit.mjs`
- `dev`: `vite`
- `build`: `node scripts/ci/check-supabase-env.mjs && vite build`
- `build:dev`: `vite build --mode development`
- `lint`: `eslint .`
- `lint:a11y`: `node scripts/ci/check-botoes-icone.mjs`
- `lint:copy`: `node scripts/ci/check-copy.mjs`
- `typecheck`: `tsc --noEmit -p tsconfig.app.json && tsc --noEmit -p tsconfig.node.json`
- `test:guard-env`: `node --test scripts/ci/check-supabase-env.unit.mjs`
- `test`: `vitest run`
- `test:ci`: `vitest run --coverage --reporter=verbose`
- `test:contracts`: `vitest run supabase/functions`
- `test:edge`: `bunx --bun deno@2 test --allow-env --allow-read --allow-net=deno.land,esm.sh,registry.npmjs.org supabase/functions/_shared`
- `preview`: `vite preview`
- `prepare`: `husky`
- `graph:setup`: `bash scripts/graphify/setup.sh`
- `postinstall`: `node ./scripts/patch-recharts.cjs`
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
- `AGENTS.md` — AGENTS.md — Task Gifts V2 (160 linhas)
- `AUDIT_INVENTORY_CHECKLIST.md` — ✅ Checklist de Inventário Auditável (24 linhas)
- `CLAUDE.md` (2 linhas)
- `DESIGN_SYSTEM_REPORT.md` — 📊 Task Gifts - Relatório Completo do Design System (360 linhas)
- `ENTERPRISE_AUDIT_REPORT.md` — 🏆 Relatório de Auditoria de Software Enterprise (111 linhas)
- `ESTADO_ATUAL.md` — Estado Atual do Sistema — TaskGifts v2 (494 linhas)
- `GAMIFICATION_AUDIT_REPORT.md` — 🎮 Auditoria de Gamificação - Status de Implementação (44 linhas)
- `INVENTARIO_FUNCIONALIDADES.md` — 📋 INVENTÁRIO COMPLETO DE FUNCIONALIDADES E FERRAMENTAS (1065 linhas)
- `PADROES_LAYOUT_UX.md` — 📐 PADRÕES DE LAYOUT/UX - TASK GIFTS (1584 linhas)
- `PENDENCIAS.md` — PENDÊNCIAS (37 linhas)
- `README.md` — Task Gifts V2 — Plataforma de Gamificação Corporativa (85 linhas)
- `RELATORIO_CI.md` — RELATÓRIO CI — Task_Gifts_V2 (79 linhas)
- `SYSTEM_INVENTORY_AUDIT.md` — 📊 Relatório de Auditoria Enterprise & Inventário Minucioso do Sistema (81 linhas)
- `SYSTEM_RELIABILITY_AUDIT.md` — 🛡️ Relatório de Auditoria de Confiabilidade e Robustez (Versão 10/10) (49 linhas)
- `audit_report.md` — 📊 Relatório de Auditoria Enterprise & Inventário Minucioso do Sistema (81 linhas)
- `docs/AUTOMACAO_LOCAL.md` — Automação local — Task_Gifts_V2 (82 linhas)
- `docs/auditoria-rpc-2811.md` — Auditoria das RPCs do front contra o banco vivo (82 linhas)
- `docs/incidente-migrate-helper.md` — Incidente: `migrate-helper` vaza credenciais administrativas (81 linhas)
- `docs/prod-readiness.md` — Prod Readiness — TaskGifts (Task_Gifts_V2) (199 linhas)
- subpastas de docs/: docs/estado (11), docs/agentes (8), docs/pendencias (8), docs/contexto (2), docs/planos (2), docs/ux (1)


## Últimos commits
- 2026-12-06 `45f0aa4` feat(telemetria): MutationCache global classifica erro de mutation (etapa 194) (#486)
- 2026-12-06 `4af9c73` feat(erros): codigo de suporte e reporte real ao Sentry nos boundaries (etapa 192) (#484)
- 2026-12-06 `2a6ce73` docs(ux): KPIs de navegacao com baseline medido e regra de decisao (etapa 190) (#483)
- 2026-12-05 `43296fc` feat(pesquisas): pesquisa SUS trimestral com score comparavel (etapa 187) (#481)
- 2026-12-05 `03eba6e` feat(a11y): etapa 189 - busca acessivel pelos atalhos e teste das 5 rotas (#475)
- 2026-12-05 `1b766ee` feat(telemetria): registra rota 404 em producao (etapa 184) (#478)
- 2026-12-05 `6aaba1b` feat(observabilidade): Sentry nomeia a transacao pelo padrao da rota (etapa 186) (#480)
- 2026-12-05 `ab2a9bf` feat(perf): Web Vitals de campo por rota (etapa 185) (#479)
- 2026-12-05 `8f68db7` feat(mobile,loja): Voltar do celular fecha modal e erro visivel no resgate (etapas 180 e 181) (#474)
- 2026-12-05 `4362a2f` test(nav): etapa 188 - trava link morto comparando destino com rota (#476)
- 2026-12-05 `6e350c6` feat(nav): etapa 183 - mede o Voltar (botao, gesto, navegador e fallback) (#477)
- 2026-12-05 `a84cd8f` feat(pwa): avisa as outras janelas quando ha versao nova (etapa 178) (#473)
- 2026-12-05 `0902726` feat(notificacoes): folha no celular, pagina /notificacoes com abas e agrupamento (etapa 175) (#471)
- 2026-12-05 `a20e3f5` feat(loja,duelos): link compartilhado de recompensa e de novo duelo (etapa 176) (#470)
- 2026-12-05 `844595f` fix(busca): resultado de quest respeita o papel e abre o item (etapa 179) (#469)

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
