# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 57.3 MB |
| schema public | 15.6 MB |
| schema copilot | 104.0 KB |
| schema _internal | 64.0 KB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.login_attempts | ~1.1k | 888.0 KB | 352.0 KB | 496.0 KB | ~250 | ~530 | ~18.1k | 2026-12-10 |
| public.push_outbox_health_snapshots | ~3.4k | 832.0 KB | 416.0 KB | 376.0 KB | ~500 | ~70 | ~7k | 2026-12-20 |
| public.query_telemetry | ~1.4k | 440.0 KB | 184.0 KB | 216.0 KB | 0 | ~180 | ~20 | 2027-01-01 |
| public.notifications | ~140 | 344.0 KB | 136.0 KB | 168.0 KB | 7 | ~1.1k | ~25.1k | 2026-12-29 |
| public.profiles | 8 | 296.0 KB | 8.0 KB | 248.0 KB | ~30 | ~133.7k | ~160 | 2026-12-16 |
| public.push_outbox | ~170 | 272.0 KB | 120.0 KB | 112.0 KB | ~60 | ~118.9k | ~658.2k | 2026-12-13 |
| public.security_alerts | 1 | 192.0 KB | 8.0 KB | 176.0 KB | ~20 | ~7.3k | 0 |  |
| public.zapp_mensagens | ~50 | 160.0 KB | 40.0 KB | 80.0 KB | ~20 | ~5.5k | ~10.5k | 2027-01-02 |
| public.achievements | ~60 | 144.0 KB | 16.0 KB | 96.0 KB | 0 | ~7.8k | ~530 |  |
| public.engagement_answers | 0 | 144.0 KB | 8.0 KB | 128.0 KB | 6 | ~100 | ~10 |  |
| public.sales_campaigns | 5 | 128.0 KB | 8.0 KB | 112.0 KB | 7 | ~1.3k | 0 |  |
| public.pesos_tarefa | ~100 | 120.0 KB | 32.0 KB | 48.0 KB | 0 | ~80 | ~240 | 2026-12-31 |
| public.announcements | 5 | 112.0 KB | 8.0 KB | 96.0 KB | 1 | ~4.5k | 3 |  |
| public.auction_bids | 9 | 112.0 KB | 8.0 KB | 96.0 KB | 9 | ~130 | 3 |  |
| public.department_war_contributions | ~10 | 112.0 KB | 8.0 KB | 96.0 KB | 0 | ~100 | 4 |  |
| public.engagement_question_pool | 6 | 112.0 KB | 8.0 KB | 96.0 KB | ~10 | ~80 | ~50 |  |
| public.lucky_wheel_spins | 3 | 112.0 KB | 8.0 KB | 96.0 KB | 0 | ~980 | ~30 |  |
| public.rate_limit_logs | 1 | 112.0 KB | 8.0 KB | 96.0 KB | 2 | ~370 | 2 |  |
| copilot.plan_status | ~390 | 104.0 KB | 56.0 KB | 16.0 KB | 0 | 3 | ~390 |  |
| public.board_player_states | 1 | 104.0 KB | 8.0 KB | 88.0 KB | 3 | ~500 | ~20 |  |
| public.audit_logs | 4 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~2.4k | ~2.2k |  |
| public.blocked_ips | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 5 | ~23.1k | 0 |  |
| public.climate_pillar_scores | 0 | 96.0 KB | 8.0 KB | 80.0 KB | ~20 | ~80 | ~20 |  |
| public.departments | 8 | 96.0 KB | 8.0 KB | 80.0 KB | 6 | ~12.4k | ~8k |  |
| public.geo_access_logs | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 1 | ~90 | 1 |  |
| public.kudos | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 2 | ~1.3k | ~20 |  |
| public.learning_trails | 3 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~11.8k | 1 |  |
| public.notification_preferences | 8 | 96.0 KB | 32.0 KB | 32.0 KB | 8 | ~350 | ~1.6k |  |
| public.password_reset_requests | 0 | 96.0 KB | 8.0 KB | 80.0 KB | ~20 | ~200 | 3 |  |
| public.scratch_cards | 9 | 96.0 KB | 8.0 KB | 80.0 KB | ~20 | ~150 | ~30 |  |
| public.shop_purchases | 1 | 96.0 KB | 8.0 KB | 80.0 KB | 6 | ~220 | 0 |  |
| public.tournament_participants | 4 | 96.0 KB | 8.0 KB | 80.0 KB | 2 | ~100 | ~30 |  |
| public.wager_entries | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 2 | ~90 | 0 |  |
| public.engagement_question_assignments | ~20 | 88.0 KB | 8.0 KB | 80.0 KB | ~20 | ~140 | ~30 |  |
| public.quiz_answers | 5 | 88.0 KB | 8.0 KB | 80.0 KB | 3 | ~60 | 8 |  |
| public.bingo_cards | 1 | 80.0 KB | 8.0 KB | 48.0 KB | 0 | ~100 | 6 |  |
| public.board_moves | 3 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~90 | 6 |  |
| public.card_definitions | ~10 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~70 | ~30 |  |
| public.card_packs | 6 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~90 | 3 |  |
| public.climate_question_answers | 0 | 80.0 KB | 8.0 KB | 48.0 KB | ~10 | ~80 | ~10 | 2026-11-24 |
| public.climate_surveys | 1 | 80.0 KB | 8.0 KB | 64.0 KB | ~10 | ~4k | 1 |  |
| public.colaboradores_sem_conta | ~10 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~1.6k | ~40 |  |
| public.ip_whitelist | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~56k | 1 |  |
| public.league_history | 2 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~2.1k | 0 |  |
| public.leagues | 6 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~7.4k | ~20 |  |
| public.level_configs | ~20 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~114.6k | ~20 |  |
| public.lightning_quiz_sessions | 1 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~120 | 6 |  |
| public.lucky_wheel_payout_snapshots | ~120 | 80.0 KB | 16.0 KB | 32.0 KB | 2 | ~200 | ~480 |  |
| public.new_device_alerts | 1 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~50 | 0 |  |
| public.nr1_factor_mappings | ~20 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~50 | ~20 |  |
| public.position_task_templates | ~20 | 80.0 KB | 16.0 KB | 32.0 KB | ~40 | ~80 | 0 |  |
| public.tournament_matches | 3 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~50 | 2 |  |
| public.user_challenges | ~40 | 80.0 KB | 16.0 KB | 32.0 KB | ~40 | ~3.3k | 0 |  |
| public.user_devices | 1 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~80 | 0 |  |
| public.action_plans | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~70 | 0 |  |
| public.climate_survey_responses | 0 | 72.0 KB | 8.0 KB | 64.0 KB | ~20 | ~230 | ~50 |  |
| public.geo_allowed_countries | ~10 | 72.0 KB | 8.0 KB | 64.0 KB | 2 | ~100 | 0 |  |
| public.role_permissions | ~80 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~18.8k | ~510 |  |
| public.user_titles | 0 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~40 | 1 |  |
| public.ai_coach_messages | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 2 | ~2.4k | ~10 |  |
| public.auction_admin_events | 3 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~70 | 1 |  |
| public.auctions | 3 | 64.0 KB | 8.0 KB | 48.0 KB | 6 | ~35.6k | ~20 |  |
| public.board_tiles | ~20 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~240 | ~10 |  |
| public.certifications | 8 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~8.5k | 0 |  |
| public.climate_benchmarks | ~20 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~70 | 0 |  |
| public.department_war_metrics | 4 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~60 | 2 |  |
| public.department_wars | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~120 | ~30 |  |
| public.economy_grants | ~20 | 64.0 KB | 8.0 KB | 48.0 KB | ~40 | ~1.4k | ~30 |  |
| public.engagement_cycles | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~110 | ~50 |  |
| public.engagement_factors | ~30 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~80 | ~30 |  |
| public.executive_monthly_reports | 3 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | 4 |  |
| public.lucky_drop_claims | 2 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~3.4k | ~2.1k |  |
| public.lucky_wheel_prize_audit | ~10 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~60 | 8 |  |
| public.memory_sessions | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~100 | 5 |  |
| public.permissions | ~40 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~185.7k | ~130 |  |
| public.prediction_stakes | 0 | 64.0 KB | 0 B | 56.0 KB | 0 | ~80 | 0 |  |
| public.quiz_questions | ~10 | 64.0 KB | 8.0 KB | 48.0 KB | ~10 | ~160 | 5 |  |
| public.quiz_scores | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~90 | 0 |  |
| public.sequence_steps | ~20 | 64.0 KB | 8.0 KB | 48.0 KB | 4 | ~60 | 8 |  |
| public.session_logs | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 3 | ~360 | 0 |  |
| public.shop_promotions | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~10 | ~3.3k | ~1.1k |  |
| public.two_factor_sessions | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~20 | 6 |  |
| public.wager_questions | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 9 | ~110 | 1 |  |
| public.zapp_grupos_trabalho | 8 | 64.0 KB | 8.0 KB | 48.0 KB | 4 | ~150 | ~30 |  |
| public.attendance_records | 0 | 56.0 KB | 8.0 KB | 40.0 KB | 1 | ~6.6k | ~20 |  |
| public.boss_battle_damage | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~80 | 0 |  |
| public.department_war_departments | 4 | 56.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | 5 |  |
| public.development_plans | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~130 | 0 |  |
| public.module_progress | 2 | 56.0 KB | 8.0 KB | 48.0 KB | ~10 | ~2.9k | ~20 |  |
| public.saved_filters | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~80 | 0 |  |
| public.sequence_attempts | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~80 | 0 |  |
| public.team_members | 1 | 56.0 KB | 8.0 KB | 48.0 KB | 1 | ~2.4k | 6 |  |
| public.trail_enrollments | 2 | 56.0 KB | 8.0 KB | 48.0 KB | 2 | ~11.7k | ~10 |  |
| public.user_achievements | ~10 | 56.0 KB | 8.0 KB | 48.0 KB | 4 | ~43.2k | ~1.4k |  |
| public.user_avatar_config | 0 | 56.0 KB | 0 B | 56.0 KB | 0 | ~60 | 0 |  |
| public.user_cards | ~10 | 56.0 KB | 8.0 KB | 48.0 KB | 3 | ~100 | ~10 |  |
| public.user_leagues | 3 | 56.0 KB | 8.0 KB | 48.0 KB | ~20 | ~4.3k | ~360 |  |
| public.api_request_logs | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~47.2k | 0 |  |
| public.bingo_board_tasks | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~50 | 3 |  |
| public.campaign_result_rows | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~80 | 1 |  |
| public.campaign_team_split_entries | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~80 | 1 |  |
| public.campaign_teams | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~80 | 1 |  |
| public.challenge_templates | ~10 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~80 | ~10 |  |
| public.climate_survey_questions | ~10 | 48.0 KB | 8.0 KB | 32.0 KB | ~30 | ~200 | ~90 |  |
| public.custom_badges | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~70 | 0 |  |
| public.custom_titles | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~80 | 0 |  |
| public.department_missions | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~5.4k | ~310 |  |
| public.external_tasks | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~80 | 0 |  |
| public.feedback_cycles | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~90 | 0 |  |
| public.feedback_requests | 8 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~70 | 0 |  |
| public.gamification_themes | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~80 | 1 |  |
| public.goals | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 4 | ~5.2k | 3 |  |
| public.indicadores_360_chaves | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~20 | ~20 |  |
| public.ip_access_logs | 5 | 48.0 KB | 8.0 KB | 32.0 KB | 3 | ~100 | 0 |  |
| public.key_results | 7 | 48.0 KB | 8.0 KB | 32.0 KB | 3 | ~60 | 0 |  |
| public.lightning_quiz_questions | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~60 | 2 |  |
| public.lucky_wheel_prizes | ~10 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~380 | ~40 |  |
| public.memory_pairs | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~50 | 3 |  |
| public.notification_templates | 7 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~70 | ~20 |  |
| public.nr1_risk_categories | 8 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~80 | 9 |  |
| public.onboarding_progress | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~2.9k | 1 |  |
| public.opinions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~60 | 1 |  |
| public.positions | ~10 | 48.0 KB | 8.0 KB | 32.0 KB | ~20 | ~140 | 0 |  |
| public.postmortems | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~100 | 0 |  |
| public.power_ups | 3 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~30 | 6 |  |
| public.pulse_responses | ~10 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~840 | 0 |  |
| public.pulse_surveys | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~3.6k | ~10 |  |
| public.purchase_approvals | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 6 | ~70 | 0 |  |
| public.push_subscriptions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~380 | 1 |  |
| public.quiz_options | ~50 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~120 | 2 |  |
| public.roles | 5 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~5.8k | ~20 |  |
| public.sla_targets | 8 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~70 | 8 |  |
| public.task_scores | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~43k | 0 |  |
| public.tournaments | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~170 | ~20 |  |
| public.trail_modules | ~10 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~110 | ~660 |  |
| public.user_two_factor | 0 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~73.8k | 6 |  |
| public.ai_course_jobs | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~100 | 1 |  |
| public.attendance_settings | 1 | 40.0 KB | 8.0 KB | 32.0 KB | 0 | ~2.8k | 0 |  |
| public.card_set_claims | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | 3 |  |
| public.development_plan_actions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~80 | 0 |  |
| public.engagement_action_playbooks | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | 1 |  |
| public.enps_responses | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~80 | 0 |  |
| public.enps_surveys | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~2.9k | 0 |  |
| public.entity_versions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | 0 |  |
| public.geo_settings | 1 | 40.0 KB | 8.0 KB | 32.0 KB | 3 | ~22.7k | 0 |  |
| public.lucky_wheel_whatif_snapshots | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | 0 |  |
| public.nine_box_evaluations | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~120 | 0 |  |
| public.org_members | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~45.5k | 1 |  |
| public.postmortem_actions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~240 | 0 |  |
| public.push_notification_logs | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | 0 |  |
| public.runbook_executions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~80 | 0 |  |
| public.tarefa_pontuada | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.user_certifications | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~370 | ~20 |  |
| public.user_combos | ~40 | 40.0 KB | 8.0 KB | 32.0 KB | 5 | ~230 | ~3k |  |
| public.user_power_ups | 0 | 40.0 KB | 8.0 KB | 32.0 KB | 1 | ~20 | 6 |  |
| public.user_roles | 1 | 40.0 KB | 8.0 KB | 32.0 KB | ~10 | ~63.9k | ~20 |  |
| public.wager_integrity_reviews | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~100 | 0 |  |
| public.webhook_idempotency | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~1.9k | 0 |  |
| _internal.dispatch_config | 2 | 32.0 KB | 8.0 KB | 16.0 KB | 2 | ~137.5k | ~16.3k |  |
| _internal.migration_log | ~20 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~30 | ~20 |  |
| public.avatar_items | ~30 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~250 | 0 |  |
| public.bingo_boards | 1 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~70 | ~30 |  |
| public.bingo_marks | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~70 | 2 |  |
| public.board_trails | 1 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~200 | ~20 |  |
| public.boss_battle_rewards | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~70 | 0 |  |
| public.boss_battles | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~210 | 0 |  |
| public.boss_win_rate_goals | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~200 | 0 |  |
| public.campaign_participants | 0 | 32.0 KB | 0 B | 32.0 KB | 0 | ~100 | 0 |  |
| public.campaign_progress_events | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~80 | 0 |  |
| public.campaign_team_members | 0 | 32.0 KB | 0 B | 32.0 KB | 0 | ~1.1k | 1 |  |
| public.card_trades | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~240 | 2 |  |
| public.celebrations | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~8k | 0 |  |
| public.checkin_templates | 1 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~50 | 0 |  |
| public.cron_job_watch_baseline | 3 | 32.0 KB | 8.0 KB | 16.0 KB | 6 | ~180 | ~1k |  |
| public.custom_quests | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~640 | 0 |  |
| public.department_war_results | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 1 |  |
| public.direct_duels | 1 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~100 | 0 |  |
| public.engagement_snapshots | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.extrato_pontos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.feedback_questions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | 1 |  |
| public.feedback_results | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.geo_blocking_rules | 0 | 32.0 KB | 0 B | 32.0 KB | 0 | ~80 | 0 |  |
| public.goal_templates | ~10 | 32.0 KB | 8.0 KB | 16.0 KB | 5 | ~90 | ~20 |  |
| public.goal_updates | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.kudos_badges | 8 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~1.6k | 0 |  |
| public.liberacoes_de_banco | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 9 | 0 |  |
| public.lightning_quiz_answers | 0 | 32.0 KB | 0 B | 32.0 KB | 0 | ~80 | 2 |  |
| public.lucky_wheel_settings | 1 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~200 | 1 |  |
| public.memory_decks | 2 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~80 | ~20 |  |
| public.mentorship_missions | 8 | 32.0 KB | 8.0 KB | 16.0 KB | 8 | ~70 | 0 |  |
| public.org_theme_history | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 1 |  |
| public.organizations | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~12.3k | 2 |  |
| public.pdi_templates | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 4 | ~50 | 2 |  |
| public.rate_limit_rules | ~10 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~3k | 1 |  |
| public.registros_excluidos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~10 | 0 |  |
| public.scratch_card_prizes | 7 | 32.0 KB | 8.0 KB | 16.0 KB | 7 | ~100 | 4 |  |
| public.sequence_procedures | 3 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~90 | ~20 |  |
| public.shop_rewards | ~10 | 32.0 KB | 8.0 KB | 16.0 KB | ~10 | ~5.3k | 3 |  |
| public.trail_prerequisites | 0 | 32.0 KB | 0 B | 32.0 KB | 0 | ~7.7k | 0 |  |
| public.user_competency_assessments | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | 0 |  |
| public.user_demographic_values | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.ux_events | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.ux_feedback | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | ~10 |  |
| public.ux_flow_events | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.wager_integrity_review_events | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~100 | 1 |  |
| public.webauthn_challenges | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~3.8k | 0 |  |
| public.webauthn_credentials | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~70 | ~20 |  |
| public.webhook_subscriptions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~4.1k | 0 |  |
| public.weekly_challenges | ~10 | 32.0 KB | 8.0 KB | 16.0 KB | ~30 | ~4.6k | 2 |  |
| public.action_plan_items | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 0 |  |
| public.action_plan_updates | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 0 |  |
| public.activity_reactions | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~580 | 0 |  |
| public.announcement_reactions | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~480 | 0 |  |
| public.atraso_pendente_do_gestor | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.campaign_result_imports | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~80 | 1 |  |
| public.campaign_team_split_batches | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~100 | 2 |  |
| public.checkins | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~200 | 0 |  |
| public.colaborador_vinculo | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.competencies | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | 0 |  |
| public.custom_ranks | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 0 |  |
| public.department_rankings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | 0 |  |
| public.evento_inbox | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 0 |  |
| public.external_api_keys | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~80 | 1 |  |
| public.feedback_evaluations | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 0 |  |
| public.feedback_responses | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 0 |  |
| public.lucky_wheel_settings_audit | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | 0 |  |
| public.mentorship_mission_progress | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~40 | 0 |  |
| public.mentorship_pairs | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~70 | 0 |  |
| public.mood_entries | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~7.6k | 0 |  |
| public.opinion_responses | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 0 |  |
| public.opinion_supports | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~80 | 0 |  |
| public.opinion_tags | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 0 |  |
| public.pdi_checkins | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 0 |  |
| public.pdi_mentors | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 0 |  |
| public.position_competencies | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.prediction_admin_events | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~70 | 1 |  |
| public.prediction_markets | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~47.4k | 0 |  |
| public.prediction_options | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 1 |  |
| public.push_sync_events | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~80 | 9 |  |
| public.quest_assignments | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~1.5k | 0 |  |
| public.quest_steps | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 0 |  |
| public.seasonal_challenges | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | 0 |  |
| public.tarefa_pontuacao_config | 1 | 24.0 KB | 8.0 KB | 16.0 KB | 0 | ~20 | 1 |  |
| public.task_penalties | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | 0 |  |
| public.user_avatar_items | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~40 | 0 |  |
| public.user_mission_progress | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~380 | 2 |  |
| public.user_permission_groups | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.user_positions | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~43k | 2 |  |
| public.user_seasonal_progress | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.wager_budget_settings | 1 | 24.0 KB | 8.0 KB | 16.0 KB | 0 | ~80 | 1 |  |
| public.webhook_delivery_logs | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~47.5k | 0 |  |
| public.activity_comments | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~1.1k | 0 |  |
| public.announcement_reads | 0 | 16.0 KB | 0 B | 16.0 KB | 0 | ~680 | 0 |  |
| public.attendance_streaks | 0 | 16.0 KB | 0 B | 16.0 KB | 0 | ~6.4k | 0 |  |
| public.colaborador_grupo_suprimento | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~970 | ~1.2k |  |
| public.demographic_attributes | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~50 | 0 |  |
| public.mentorship_requests | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~40 | 0 |  |
| public.penalty_rules | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~50 | 0 |  |
| public.permission_groups | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~50 | 0 |  |
| public.seasonal_events | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~3.2k | 0 |  |
| public.tarefa_evento_estado | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.tarefa_penalidade_aplicada | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~10 | 0 |  |


## Índices nunca usados (candidatos a remoção; ignore PK/UNIQUE)

| índice | tabela | tamanho |
|---|---|---|
| idx_login_attempts_email_created | public.login_attempts | 120.0 KB |
| idx_login_attempts_ip_created | public.login_attempts | 88.0 KB |


## Storage

_nenhum_


## Auth (agregados)

| métrica | valor |
|---|---|
| usuários (~) | 8 |
| confirmados (~) | 8 |
| criados últimos 30d (~) | 0 |

| provider | usuários (~) |
|---|---|
| email | 7 |
| google | 1 |


## Consultas mais custosas (pg_stat_statements, desde o último reset)
| role | chamadas (~) | total ms (~) | média ms | query |
|---|---|---|---|---|
| postgres | ~153.3k | ~1M | 6.84 | `SELECT net.http_post(url:=$1,headers:=$2::jsonb,body:=$3::jsonb)` |
| postgres | ~1.2k | ~968.6k | 793.94 | `SELECT jobid, runid, status, start_time, end_time, EXTRACT($2 FROM (end_time - start_time))::numeric(10,2) AS seconds, left(return_message, $3) AS return_message FROM (SELECT *, row_number() OVER (PARTITION BY jobid ORDE` |
| postgres | ~1.2k | ~754.5k | 614.39 | `SELECT cp.table_schema AS schema, cp.table_name AS "table", cp.column_name AS "column", cp.grantee, string_agg(cp.privilege_type, $1 ORDER BY cp.privilege_type) AS privileges FROM information_schema.column_privileges cp ` |
| postgres | ~35.5k | ~589.4k | 16.61 | `SELECT public.close_expired_auctions()` |
| postgres | ~1.2k | ~555.1k | 447.67 | `SELECT n.nspname AS schema, c.relname AS "table", a.attnum AS position, a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type, NOT a.attnotnull AS nullable, pg_get_expr(d.adbin, d.adrelid) AS "default", NULLIF(` |
| postgres | ~36.6k | ~542.1k | 14.82 | `select net.http_post( url := (SELECT value FROM _internal.dispatch_config WHERE key = $1) \|\| $2, headers := jsonb_build_object($3,$4,$5,(SELECT value FROM _internal.dispatch_config WHERE key = $6)), body := $7::jsonb, ti` |
| postgres | ~40.2k | ~515.3k | 12.81 | `SELECT net.http_post( url := (SELECT value FROM _internal.dispatch_config WHERE key = $1) \|\| $2, headers := jsonb_build_object( $3, $4, $5, (SELECT value FROM _internal.dispatch_config WHERE key = $6) ), body := $7::json` |
| service_role | ~58.1k | ~512.4k | 8.83 | `WITH pgrst_source AS (SELECT "pgrst_call".* FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_limit" FROM json_to_record(pgrst_payload.json_data) AS _("p_limit" integer) LIMIT $4) pgrst_body , LATERAL "publ` |
| postgres | ~35.5k | ~494.5k | 13.94 | `SELECT public.auto_lock_prediction_markets()` |
| authenticator | ~910 | ~461k | 505.49 | `SELECT name FROM pg_timezone_names` |
| service_role | ~47.1k | ~422.9k | 8.98 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "_minutes", "_slo" FROM json_to_record(pgrst_payload.json_data) AS _("_minutes" integer, "_slo" numeric) L` |
| postgres | ~1.2k | ~401.2k | 323.56 | `SELECT e.extname AS name, e.extversion AS version, n.nspname AS schema, (SELECT default_version FROM pg_available_extensions a WHERE a.name = e.extname) AS available_version FROM pg_extension e JOIN pg_namespace n ON n.o` |
| postgres | ~4.8k | ~396.8k | 82.69 | `SELECT public.snapshot_push_outbox_health()` |
| postgres | ~11.8k | ~262k | 22.16 | `SELECT public.check_prediction_markets_health()` |
| postgres | ~1.2k | ~257.6k | 207.73 | `SELECT n.nspname AS schema, p.proname AS name, pg_get_function_identity_arguments(p.oid) AS args, pg_get_function_result(p.oid) AS returns, l.lanname AS language, CASE p.prokind WHEN $1 THEN $2 WHEN $3 THEN $4 WHEN $5 TH` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 2 |
| pgbouncer | idle | 1 |
| postgres | active | 1 |
| supabase_admin | active | 1 |
| supabase_admin | idle | 9 |
| supabase_admin |  | 1 |
| supabase_auth_admin | idle | 1 |


## Saúde dos serviços
```json
[
  {
    "healthy": true,
    "info": {
      "description": "GoTrue is a user registration and authentication API",
      "name": "GoTrue",
      "version": "v2.201.0"
    },
    "name": "auth",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "name": "db",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "name": "pooler",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "info": {
      "connected_cluster": 0,
      "db_connected": true,
      "healthy": true,
      "node": "realtime@2600:1f18:67fc:ac01:9d18:a424:10db:b57d",
      "region": "us-east-1",
      "replication_connected": true
    },
    "name": "realtime",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "info": {
      "db_schema": "public,graphql_public"
    },
    "name": "rest",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "name": "storage",
    "status": "ACTIVE_HEALTHY"
  }
]
```
