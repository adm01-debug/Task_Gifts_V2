# Tabelas

Um arquivo por tabela em `tables/<schema>/<tabela>.md` (colunas, constraints, índices, RLS/policies, triggers, grants). Métricas de volume em `stats.md`.

| tabela | tipo | RLS | policies | colunas | realtime | comentário |
|---|---|---|---|---|---|---|
| [_internal.dispatch_config](tables/internal/dispatch_config.md) | table | sim | 0 | 2 | não |  |
| [_internal.migration_log](tables/internal/migration_log.md) | table | não | 0 | 4 | não |  |
| [copilot.plan_status](tables/copilot/plan_status.md) | table | não | 0 | 8 | não |  |
| [public.achievements](tables/public/achievements.md) | table | sim | 2 | 10 | não | Conquistas desbloqueaveis — badges, trofeus e milestones com raridade (common/rare/epic/legendary). |
| [public.action_plan_items](tables/public/action_plan_items.md) | table | sim | 2 | 22 | não |  |
| [public.action_plan_updates](tables/public/action_plan_updates.md) | table | sim | 2 | 8 | não |  |
| [public.action_plans](tables/public/action_plans.md) | table | sim | 4 | 26 | não |  |
| [public.activity_comments](tables/public/activity_comments.md) | table | sim | 4 | 6 | não |  |
| [public.activity_reactions](tables/public/activity_reactions.md) | table | sim | 3 | 5 | não |  |
| [public.ai_coach_messages](tables/public/ai_coach_messages.md) | table | sim | 3 | 5 | não |  |
| [public.ai_course_jobs](tables/public/ai_course_jobs.md) | table | sim | 3 | 15 | não |  |
| [public.announcement_reactions](tables/public/announcement_reactions.md) | table | sim | 2 | 5 | não |  |
| [public.announcement_reads](tables/public/announcement_reads.md) | table | sim | 2 | 4 | não |  |
| [public.announcements](tables/public/announcements.md) | table | sim | 4 | 13 | não |  |
| [public.api_request_logs](tables/public/api_request_logs.md) | table | sim | 1 | 11 | não |  |
| [public.atraso_pendente_do_gestor](tables/public/atraso_pendente_do_gestor.md) | table | sim | 1 | 23 | não | E456: dossie de cada atraso e o rito que decide a natureza da falha (ESPEC-PESO §2.3). O sistema sozinho nunca passa de atraso simples (G1). |
| [public.attendance_records](tables/public/attendance_records.md) | table | sim | 2 | 8 | não |  |
| [public.attendance_settings](tables/public/attendance_settings.md) | table | sim | 2 | 10 | não |  |
| [public.attendance_streaks](tables/public/attendance_streaks.md) | table | sim | 2 | 7 | não |  |
| [public.auction_admin_events](tables/public/auction_admin_events.md) | table | sim | 1 | 6 | não |  |
| [public.auction_bids](tables/public/auction_bids.md) | table | sim | 2 | 9 | não |  |
| [public.auctions](tables/public/auctions.md) | table | sim | 2 | 17 | não |  |
| [public.audit_logs](tables/public/audit_logs.md) | table | sim | 4 | 11 | não | Log de auditoria de todas as acoes criticas — compliance e rastreabilidade de eventos. |
| [public.avatar_items](tables/public/avatar_items.md) | table | sim | 2 | 13 | não |  |
| [public.bingo_board_tasks](tables/public/bingo_board_tasks.md) | table | sim | 2 | 7 | não |  |
| [public.bingo_boards](tables/public/bingo_boards.md) | table | sim | 2 | 12 | não |  |
| [public.bingo_cards](tables/public/bingo_cards.md) | table | sim | 2 | 11 | não |  |
| [public.bingo_marks](tables/public/bingo_marks.md) | table | sim | 2 | 7 | não |  |
| [public.blocked_ips](tables/public/blocked_ips.md) | table | sim | 1 | 12 | não |  |
| [public.board_moves](tables/public/board_moves.md) | table | sim | 2 | 14 | não |  |
| [public.board_player_states](tables/public/board_player_states.md) | table | sim | 3 | 14 | não |  |
| [public.board_tiles](tables/public/board_tiles.md) | table | sim | 2 | 11 | não |  |
| [public.board_trails](tables/public/board_trails.md) | table | sim | 2 | 9 | não |  |
| [public.boss_battle_damage](tables/public/boss_battle_damage.md) | table | sim | 2 | 10 | não |  |
| [public.boss_battle_rewards](tables/public/boss_battle_rewards.md) | table | sim | 2 | 8 | não |  |
| [public.boss_battles](tables/public/boss_battles.md) | table | sim | 2 | 20 | não |  |
| [public.boss_win_rate_goals](tables/public/boss_win_rate_goals.md) | table | sim | 2 | 9 | não |  |
| [public.campaign_participants](tables/public/campaign_participants.md) | table | sim | 1 | 14 | não |  |
| [public.campaign_progress_events](tables/public/campaign_progress_events.md) | table | sim | 1 | 10 | não |  |
| [public.campaign_result_imports](tables/public/campaign_result_imports.md) | table | sim | 2 | 18 | não |  |
| [public.campaign_result_rows](tables/public/campaign_result_rows.md) | table | sim | 1 | 15 | não |  |
| [public.campaign_team_members](tables/public/campaign_team_members.md) | table | sim | 2 | 5 | não |  |
| [public.campaign_team_split_batches](tables/public/campaign_team_split_batches.md) | table | sim | 1 | 16 | não |  |
| [public.campaign_team_split_entries](tables/public/campaign_team_split_entries.md) | table | sim | 1 | 16 | não |  |
| [public.campaign_teams](tables/public/campaign_teams.md) | table | sim | 2 | 16 | não |  |
| [public.card_definitions](tables/public/card_definitions.md) | table | sim | 2 | 10 | não |  |
| [public.card_packs](tables/public/card_packs.md) | table | sim | 2 | 11 | não |  |
| [public.card_set_claims](tables/public/card_set_claims.md) | table | sim | 2 | 11 | não |  |
| [public.card_trades](tables/public/card_trades.md) | table | sim | 4 | 11 | não |  |
| [public.celebrations](tables/public/celebrations.md) | table | sim | 3 | 13 | não |  |
| [public.certifications](tables/public/certifications.md) | table | sim | 2 | 13 | não |  |
| [public.challenge_templates](tables/public/challenge_templates.md) | table | sim | 1 | 10 | não |  |
| [public.checkin_templates](tables/public/checkin_templates.md) | table | sim | 3 | 7 | não |  |
| [public.checkins](tables/public/checkins.md) | table | sim | 4 | 14 | não |  |
| [public.climate_benchmarks](tables/public/climate_benchmarks.md) | table | sim | 2 | 12 | não |  |
| [public.climate_pillar_scores](tables/public/climate_pillar_scores.md) | table | sim | 2 | 9 | não |  |
| [public.climate_question_answers](tables/public/climate_question_answers.md) | table | sim | 1 | 8 | não |  |
| [public.climate_survey_questions](tables/public/climate_survey_questions.md) | table | sim | 4 | 11 | não |  |
| [public.climate_survey_responses](tables/public/climate_survey_responses.md) | table | sim | 1 | 8 | não |  |
| [public.climate_surveys](tables/public/climate_surveys.md) | table | sim | 4 | 17 | não |  |
| [public.colaborador_grupo_suprimento](tables/public/colaborador_grupo_suprimento.md) | table | sim | 4 | 4 | não | Colaborador que nao quer receber o aviso no grupo do departamento (Zapp). |
| [public.colaborador_vinculo](tables/public/colaborador_vinculo.md) | table | sim | 1 | 5 | não | De-para entre o colaborador do Departamento Pessoal (ids.dp_colaborador_id) e o perfil daqui. Sem ele o evento de tarefa chega sem dono da pontuacao. |
| [public.colaboradores_sem_conta](tables/public/colaboradores_sem_conta.md) | table | sim | 2 | 12 | não | Colaborador do Departamento Pessoal sem conta no Task Gifts. O aviso individual vai ao telefone; sem telefone ou com opt_out, ao grupo do departamento. |
| [public.competencies](tables/public/competencies.md) | table | sim | 2 | 8 | não |  |
| [public.cron_job_watch_baseline](tables/public/cron_job_watch_baseline.md) | table | sim | 0 | 2 | não | Primeira vez que o vigia dos jobs viu cada job. Job sem linha aqui nunca foi observado, entao nao e' tratado como parado. |
| [public.custom_badges](tables/public/custom_badges.md) | table | sim | 2 | 15 | não |  |
| [public.custom_quests](tables/public/custom_quests.md) | table | sim | 4 | 16 | não |  |
| [public.custom_ranks](tables/public/custom_ranks.md) | table | sim | 2 | 16 | não |  |
| [public.custom_titles](tables/public/custom_titles.md) | table | sim | 2 | 16 | não |  |
| [public.demographic_attributes](tables/public/demographic_attributes.md) | table | sim | 2 | 14 | não |  |
| [public.department_missions](tables/public/department_missions.md) | table | sim | 2 | 14 | não |  |
| [public.department_rankings](tables/public/department_rankings.md) | table | sim | 2 | 11 | não |  |
| [public.department_war_contributions](tables/public/department_war_contributions.md) | table | sim | 2 | 8 | não |  |
| [public.department_war_departments](tables/public/department_war_departments.md) | table | sim | 2 | 6 | não |  |
| [public.department_war_metrics](tables/public/department_war_metrics.md) | table | sim | 2 | 7 | não |  |
| [public.department_war_results](tables/public/department_war_results.md) | table | sim | 2 | 13 | não |  |
| [public.department_wars](tables/public/department_wars.md) | table | sim | 2 | 17 | não |  |
| [public.departments](tables/public/departments.md) | table | sim | 2 | 6 | não | Departamentos da organizacao — suporte a hierarquia, metas de XP e rankings por departamento. |
| [public.development_plan_actions](tables/public/development_plan_actions.md) | table | sim | 5 | 16 | não |  |
| [public.development_plans](tables/public/development_plans.md) | table | sim | 5 | 13 | não |  |
| [public.direct_duels](tables/public/direct_duels.md) | table | sim | 3 | 17 | não |  |
| [public.economy_grants](tables/public/economy_grants.md) | table | sim | 1 | 9 | não |  |
| [public.engagement_action_playbooks](tables/public/engagement_action_playbooks.md) | table | sim | 2 | 11 | não |  |
| [public.engagement_answers](tables/public/engagement_answers.md) | table | sim | 2 | 11 | não |  |
| [public.engagement_cycles](tables/public/engagement_cycles.md) | table | sim | 2 | 10 | não |  |
| [public.engagement_factors](tables/public/engagement_factors.md) | table | sim | 2 | 9 | não |  |
| [public.engagement_question_assignments](tables/public/engagement_question_assignments.md) | table | sim | 2 | 7 | não |  |
| [public.engagement_question_pool](tables/public/engagement_question_pool.md) | table | sim | 2 | 15 | não |  |
| [public.engagement_snapshots](tables/public/engagement_snapshots.md) | table | sim | 2 | 15 | não |  |
| [public.enps_responses](tables/public/enps_responses.md) | table | sim | 3 | 7 | não |  |
| [public.enps_surveys](tables/public/enps_surveys.md) | table | sim | 2 | 12 | não |  |
| [public.entity_versions](tables/public/entity_versions.md) | table | sim | 2 | 8 | não |  |
| [public.evento_inbox](tables/public/evento_inbox.md) | table | sim | 0 | 9 | não |  |
| [public.executive_monthly_reports](tables/public/executive_monthly_reports.md) | table | sim | 2 | 22 | não |  |
| [public.external_api_keys](tables/public/external_api_keys.md) | table | sim | 1 | 16 | não |  |
| [public.external_tasks](tables/public/external_tasks.md) | table | sim | 2 | 28 | não |  |
| [public.extrato_pontos](tables/public/extrato_pontos.md) | table | sim | 1 | 12 | não | E456: extrato de pontos so de acrescimo. Correcao e lancamento novo com estorna_id; nada e apagado nem alterado. |
| [public.feedback_cycles](tables/public/feedback_cycles.md) | table | sim | 2 | 19 | não |  |
| [public.feedback_evaluations](tables/public/feedback_evaluations.md) | table | sim | 3 | 11 | não |  |
| [public.feedback_questions](tables/public/feedback_questions.md) | table | sim | 1 | 15 | não |  |
| [public.feedback_requests](tables/public/feedback_requests.md) | table | sim | 4 | 9 | não |  |
| [public.feedback_responses](tables/public/feedback_responses.md) | table | sim | 4 | 8 | não |  |
| [public.feedback_results](tables/public/feedback_results.md) | table | sim | 2 | 14 | não |  |
| [public.gamification_themes](tables/public/gamification_themes.md) | table | sim | 2 | 11 | não |  |
| [public.geo_access_logs](tables/public/geo_access_logs.md) | table | sim | 2 | 10 | não |  |
| [public.geo_allowed_countries](tables/public/geo_allowed_countries.md) | table | sim | 2 | 7 | não |  |
| [public.geo_blocking_rules](tables/public/geo_blocking_rules.md) | table | sim | 2 | 7 | não |  |
| [public.geo_settings](tables/public/geo_settings.md) | table | sim | 2 | 6 | não |  |
| [public.goal_templates](tables/public/goal_templates.md) | table | sim | 4 | 10 | não |  |
| [public.goal_updates](tables/public/goal_updates.md) | table | sim | 2 | 8 | não |  |
| [public.goals](tables/public/goals.md) | table | sim | 7 | 16 | não |  |
| [public.indicadores_360_chaves](tables/public/indicadores_360_chaves.md) | table | sim | 0 | 9 | não | Chaves de leitura da porta indicadores-360 (Q70). Uma por consumidor; guarda só o hash sha256. |
| [public.ip_access_logs](tables/public/ip_access_logs.md) | table | sim | 1 | 8 | não |  |
| [public.ip_whitelist](tables/public/ip_whitelist.md) | table | sim | 4 | 8 | não |  |
| [public.key_results](tables/public/key_results.md) | table | sim | 2 | 12 | não |  |
| [public.kudos](tables/public/kudos.md) | table | sim | 2 | 7 | não |  |
| [public.kudos_badges](tables/public/kudos_badges.md) | table | sim | 2 | 7 | não |  |
| [public.league_history](tables/public/league_history.md) | table | sim | 2 | 8 | não |  |
| [public.leagues](tables/public/leagues.md) | table | sim | 2 | 14 | não |  |
| [public.learning_trails](tables/public/learning_trails.md) | table | sim | 4 | 15 | não |  |
| [public.level_configs](tables/public/level_configs.md) | table | sim | 2 | 10 | não |  |
| [public.liberacoes_de_banco](tables/public/liberacoes_de_banco.md) | table | sim | 2 | 10 | não | Trilha permanente de liberacoes de banco (quem liberou, qual PR, qual commit, com que evidencia). Substitui a descricao efemera do status de commit. |
| [public.lightning_quiz_answers](tables/public/lightning_quiz_answers.md) | table | sim | 3 | 9 | não |  |
| [public.lightning_quiz_questions](tables/public/lightning_quiz_questions.md) | table | sim | 2 | 9 | não |  |
| [public.lightning_quiz_sessions](tables/public/lightning_quiz_sessions.md) | table | sim | 2 | 17 | não |  |
| [public.login_attempts](tables/public/login_attempts.md) | table | sim | 1 | 7 | não | Log de tentativas de login — usado para lockout automatico e deteccao de forca bruta. |
| [public.lucky_drop_claims](tables/public/lucky_drop_claims.md) | table | sim | 1 | 7 | não | Aberturas do lucky drop. O valor e a raridade sao decididos por open_lucky_drop, nunca pelo cliente. |
| [public.lucky_wheel_payout_snapshots](tables/public/lucky_wheel_payout_snapshots.md) | table | sim | 1 | 14 | não |  |
| [public.lucky_wheel_prize_audit](tables/public/lucky_wheel_prize_audit.md) | table | sim | 1 | 7 | não |  |
| [public.lucky_wheel_prizes](tables/public/lucky_wheel_prizes.md) | table | sim | 2 | 12 | não |  |
| [public.lucky_wheel_settings](tables/public/lucky_wheel_settings.md) | table | sim | 1 | 5 | não |  |
| [public.lucky_wheel_settings_audit](tables/public/lucky_wheel_settings_audit.md) | table | sim | 1 | 5 | não |  |
| [public.lucky_wheel_spins](tables/public/lucky_wheel_spins.md) | table | sim | 2 | 9 | não |  |
| [public.lucky_wheel_whatif_snapshots](tables/public/lucky_wheel_whatif_snapshots.md) | table | sim | 1 | 14 | não |  |
| [public.memory_decks](tables/public/memory_decks.md) | table | sim | 2 | 8 | não |  |
| [public.memory_pairs](tables/public/memory_pairs.md) | table | sim | 2 | 6 | não |  |
| [public.memory_sessions](tables/public/memory_sessions.md) | table | sim | 2 | 15 | não |  |
| [public.mentorship_mission_progress](tables/public/mentorship_mission_progress.md) | table | sim | 1 | 10 | não |  |
| [public.mentorship_missions](tables/public/mentorship_missions.md) | table | sim | 2 | 11 | não |  |
| [public.mentorship_pairs](tables/public/mentorship_pairs.md) | table | sim | 3 | 10 | não |  |
| [public.mentorship_requests](tables/public/mentorship_requests.md) | table | sim | 3 | 8 | não |  |
| [public.module_progress](tables/public/module_progress.md) | table | sim | 1 | 7 | não |  |
| [public.mood_entries](tables/public/mood_entries.md) | table | sim | 2 | 9 | não |  |
| [public.new_device_alerts](tables/public/new_device_alerts.md) | table | sim | 3 | 8 | não |  |
| [public.nine_box_evaluations](tables/public/nine_box_evaluations.md) | table | sim | 5 | 14 | não |  |
| [public.notification_preferences](tables/public/notification_preferences.md) | table | sim | 1 | 22 | não |  |
| [public.notification_templates](tables/public/notification_templates.md) | table | sim | 4 | 13 | não | Modelos de notificacao (assunto/corpo com {{variaveis}}). Editaveis pelo admin; lidos por notificationTemplatesService.render. |
| [public.notifications](tables/public/notifications.md) | table | sim | 4 | 8 | não | Notificacoes in-app por usuario — suporta push, email e in-app com controle de leitura. |
| [public.nr1_factor_mappings](tables/public/nr1_factor_mappings.md) | table | sim | 2 | 5 | não |  |
| [public.nr1_risk_categories](tables/public/nr1_risk_categories.md) | table | sim | 2 | 10 | não |  |
| [public.onboarding_progress](tables/public/onboarding_progress.md) | table | sim | 1 | 9 | não |  |
| [public.opinion_responses](tables/public/opinion_responses.md) | table | sim | 2 | 6 | não |  |
| [public.opinion_supports](tables/public/opinion_supports.md) | table | sim | 2 | 4 | não |  |
| [public.opinion_tags](tables/public/opinion_tags.md) | table | sim | 1 | 4 | não |  |
| [public.opinions](tables/public/opinions.md) | table | sim | 3 | 14 | não |  |
| [public.org_members](tables/public/org_members.md) | table | sim | 2 | 5 | não |  |
| [public.org_theme_history](tables/public/org_theme_history.md) | table | sim | 2 | 5 | não |  |
| [public.organizations](tables/public/organizations.md) | table | sim | 2 | 12 | não |  |
| [public.password_reset_requests](tables/public/password_reset_requests.md) | table | sim | 3 | 13 | não |  |
| [public.pdi_checkins](tables/public/pdi_checkins.md) | table | sim | 2 | 10 | não |  |
| [public.pdi_mentors](tables/public/pdi_mentors.md) | table | sim | 3 | 7 | não |  |
| [public.pdi_templates](tables/public/pdi_templates.md) | table | sim | 4 | 12 | não |  |
| [public.penalty_rules](tables/public/penalty_rules.md) | table | sim | 2 | 14 | não |  |
| [public.permission_groups](tables/public/permission_groups.md) | table | sim | 2 | 7 | não |  |
| [public.permissions](tables/public/permissions.md) | table | sim | 2 | 8 | não |  |
| [public.pesos_tarefa](tables/public/pesos_tarefa.md) | table | sim | 1 | 21 | não | E456: peso de 1 a 5 por tipo de tarefa (ESPEC-PESO §2.1 e §3). Vigencia por data: mudanca de regra nunca recalcula o passado. |
| [public.position_competencies](tables/public/position_competencies.md) | table | sim | 2 | 8 | não |  |
| [public.position_task_templates](tables/public/position_task_templates.md) | table | sim | 2 | 16 | não |  |
| [public.positions](tables/public/positions.md) | table | sim | 2 | 8 | não |  |
| [public.postmortem_actions](tables/public/postmortem_actions.md) | table | sim | 1 | 12 | não |  |
| [public.postmortems](tables/public/postmortems.md) | table | sim | 1 | 19 | não |  |
| [public.power_ups](tables/public/power_ups.md) | table | sim | 1 | 13 | não |  |
| [public.prediction_admin_events](tables/public/prediction_admin_events.md) | table | sim | 1 | 6 | não |  |
| [public.prediction_markets](tables/public/prediction_markets.md) | table | sim | 2 | 17 | não |  |
| [public.prediction_options](tables/public/prediction_options.md) | table | sim | 2 | 6 | não |  |
| [public.prediction_stakes](tables/public/prediction_stakes.md) | table | sim | 2 | 8 | não |  |
| [public.profiles](tables/public/profiles.md) | table | sim | 3 | 22 | não | Perfis de usuarios da plataforma — dados pessoais, cargo, departamento, XP, nivel e moedas. Central para gamificacao. |
| [public.pulse_responses](tables/public/pulse_responses.md) | table | sim | 3 | 5 | não |  |
| [public.pulse_surveys](tables/public/pulse_surveys.md) | table | sim | 2 | 12 | não |  |
| [public.purchase_approvals](tables/public/purchase_approvals.md) | table | sim | 2 | 9 | não |  |
| [public.push_notification_logs](tables/public/push_notification_logs.md) | table | sim | 1 | 16 | não |  |
| [public.push_outbox](tables/public/push_outbox.md) | table | sim | 2 | 15 | não |  |
| [public.push_outbox_health_snapshots](tables/public/push_outbox_health_snapshots.md) | table | sim | 1 | 13 | não |  |
| [public.push_subscriptions](tables/public/push_subscriptions.md) | table | sim | 1 | 14 | não |  |
| [public.push_sync_events](tables/public/push_sync_events.md) | table | sim | 3 | 8 | não |  |
| [public.query_telemetry](tables/public/query_telemetry.md) | table | sim | 3 | 13 | não |  |
| [public.quest_assignments](tables/public/quest_assignments.md) | table | sim | 4 | 6 | não |  |
| [public.quest_steps](tables/public/quest_steps.md) | table | sim | 2 | 7 | não |  |
| [public.quiz_answers](tables/public/quiz_answers.md) | table | sim | 1 | 7 | não |  |
| [public.quiz_options](tables/public/quiz_options.md) | table | sim | 2 | 6 | não |  |
| [public.quiz_questions](tables/public/quiz_questions.md) | table | sim | 2 | 12 | não |  |
| [public.quiz_scores](tables/public/quiz_scores.md) | table | sim | 1 | 10 | não |  |
| [public.rate_limit_logs](tables/public/rate_limit_logs.md) | table | sim | 1 | 12 | não |  |
| [public.rate_limit_rules](tables/public/rate_limit_rules.md) | table | sim | 1 | 11 | não |  |
| [public.registros_excluidos](tables/public/registros_excluidos.md) | table | sim | 1 | 11 | não | Trilha imutável de exclusões. Sem acesso direto pela API: leitura por listar_registros_excluidos, volta por restaurar_registro_excluido. Sem FK de propósito: a trilha sobrevive ao que foi excluído. |
| [public.role_permissions](tables/public/role_permissions.md) | table | sim | 2 | 4 | não |  |
| [public.roles](tables/public/roles.md) | table | sim | 1 | 10 | não |  |
| [public.runbook_executions](tables/public/runbook_executions.md) | table | sim | 1 | 9 | não |  |
| [public.sales_campaigns](tables/public/sales_campaigns.md) | table | sim | 4 | 22 | não |  |
| [public.saved_filters](tables/public/saved_filters.md) | table | sim | 4 | 8 | não | Filtros salvos por usuários para diferentes entidades |
| [public.scratch_card_prizes](tables/public/scratch_card_prizes.md) | table | sim | 2 | 9 | não |  |
| [public.scratch_cards](tables/public/scratch_cards.md) | table | sim | 3 | 14 | não |  |
| [public.seasonal_challenges](tables/public/seasonal_challenges.md) | table | sim | 2 | 13 | não |  |
| [public.seasonal_events](tables/public/seasonal_events.md) | table | sim | 2 | 12 | não |  |
| [public.security_alerts](tables/public/security_alerts.md) | table | sim | 1 | 18 | não | Alertas de seguranca gerados automaticamente — inclui SLA tracking, MTTR e runbook execution. |
| [public.sequence_attempts](tables/public/sequence_attempts.md) | table | sim | 2 | 12 | não |  |
| [public.sequence_procedures](tables/public/sequence_procedures.md) | table | sim | 2 | 8 | não |  |
| [public.sequence_steps](tables/public/sequence_steps.md) | table | sim | 1 | 7 | não |  |
| [public.session_logs](tables/public/session_logs.md) | table | sim | 3 | 15 | não |  |
| [public.shop_promotions](tables/public/shop_promotions.md) | table | sim | 3 | 13 | não |  |
| [public.shop_purchases](tables/public/shop_purchases.md) | table | sim | 3 | 22 | não | Compras da loja. Só a função purchase_shop_reward (SECURITY DEFINER) escreve; o cliente não insere/edita/apaga. |
| [public.shop_rewards](tables/public/shop_rewards.md) | table | sim | 2 | 11 | não |  |
| [public.sla_targets](tables/public/sla_targets.md) | table | sim | 1 | 7 | não |  |
| [public.tarefa_evento_estado](tables/public/tarefa_evento_estado.md) | table | sim | 0 | 5 | não | Maior versao_dono aplicada por tarefa do dono: evento de versao menor/igual nao repete efeito economico. |
| [public.tarefa_penalidade_aplicada](tables/public/tarefa_penalidade_aplicada.md) | table | sim | 0 | 7 | não | Uma linha por tarefa e dia util: garante que a penalidade de atraso nao seja cobrada duas vezes no mesmo dia (reentrega ou evento repetido). |
| [public.tarefa_pontuacao_config](tables/public/tarefa_pontuacao_config.md) | table | sim | 1 | 9 | não |  |
| [public.tarefa_pontuada](tables/public/tarefa_pontuada.md) | table | sim | 2 | 13 | não | E289: um registro por tarefa concluida em outro sistema. Guarda origem, identificador, colaborador, data da conclusao, pontos e resultado; nunca o conteudo da tarefa. Unico por origem + identificador: a mesma conclusao nao pontua duas vezes. |
| [public.task_penalties](tables/public/task_penalties.md) | table | sim | 3 | 9 | não |  |
| [public.task_scores](tables/public/task_scores.md) | table | sim | 5 | 19 | não | Pontuacoes de tasks completadas pelos usuarios — core da mecanica de gamificacao com XP e deadlines. |
| [public.team_members](tables/public/team_members.md) | table | sim | 3 | 5 | não |  |
| [public.tournament_matches](tables/public/tournament_matches.md) | table | sim | 2 | 13 | não |  |
| [public.tournament_participants](tables/public/tournament_participants.md) | table | sim | 2 | 12 | não |  |
| [public.tournaments](tables/public/tournaments.md) | table | sim | 2 | 22 | não |  |
| [public.trail_enrollments](tables/public/trail_enrollments.md) | table | sim | 1 | 6 | não |  |
| [public.trail_modules](tables/public/trail_modules.md) | table | sim | 2 | 12 | não |  |
| [public.trail_prerequisites](tables/public/trail_prerequisites.md) | table | sim | 2 | 4 | não |  |
| [public.two_factor_sessions](tables/public/two_factor_sessions.md) | table | sim | 0 | 5 | não | Sessões de auth que já apresentaram o segundo fator. Escrita só por RPC SECURITY DEFINER; sem policy, logo nenhum cliente lê ou grava direto. |
| [public.user_achievements](tables/public/user_achievements.md) | table | sim | 2 | 4 | não | Registro de conquistas desbloqueadas por usuario. Tabela de relacionamento com timestamp de unlock. |
| [public.user_avatar_config](tables/public/user_avatar_config.md) | table | sim | 3 | 8 | não |  |
| [public.user_avatar_items](tables/public/user_avatar_items.md) | table | sim | 2 | 4 | não |  |
| [public.user_cards](tables/public/user_cards.md) | table | sim | 2 | 7 | não |  |
| [public.user_certifications](tables/public/user_certifications.md) | table | sim | 4 | 14 | não |  |
| [public.user_challenges](tables/public/user_challenges.md) | table | sim | 1 | 17 | não |  |
| [public.user_combos](tables/public/user_combos.md) | table | sim | 4 | 10 | não |  |
| [public.user_competency_assessments](tables/public/user_competency_assessments.md) | table | sim | 2 | 11 | não |  |
| [public.user_demographic_values](tables/public/user_demographic_values.md) | table | sim | 2 | 9 | não |  |
| [public.user_devices](tables/public/user_devices.md) | table | sim | 3 | 16 | não |  |
| [public.user_leagues](tables/public/user_leagues.md) | table | sim | 3 | 10 | não |  |
| [public.user_mission_progress](tables/public/user_mission_progress.md) | table | sim | 1 | 9 | não |  |
| [public.user_permission_groups](tables/public/user_permission_groups.md) | table | sim | 2 | 4 | não |  |
| [public.user_positions](tables/public/user_positions.md) | table | sim | 3 | 7 | não |  |
| [public.user_power_ups](tables/public/user_power_ups.md) | table | sim | 1 | 7 | não |  |
| [public.user_roles](tables/public/user_roles.md) | table | sim | 2 | 4 | não |  |
| [public.user_seasonal_progress](tables/public/user_seasonal_progress.md) | table | sim | 2 | 8 | não |  |
| [public.user_titles](tables/public/user_titles.md) | table | sim | 2 | 6 | não |  |
| [public.user_two_factor](tables/public/user_two_factor.md) | table | sim | 3 | 12 | não |  |
| [public.ux_events](tables/public/ux_events.md) | table | sim | 3 | 10 | não | Evento de navegacao do front (page_view por rota). Escrita em lote pelo hook useRouteTelemetry; leitura na aba Navegacao de /admin/telemetria. |
| [public.ux_feedback](tables/public/ux_feedback.md) | table | sim | 3 | 8 | não |  |
| [public.ux_flow_events](tables/public/ux_flow_events.md) | table | sim | 3 | 9 | não | Funil de fluxos (etapa 199). Nenhuma PII: so flow/phase/step/sessao/viewport. Abandono e calculado no relatorio (timeout 30 min), nunca no cliente. |
| [public.wager_budget_settings](tables/public/wager_budget_settings.md) | table | sim | 2 | 6 | não |  |
| [public.wager_entries](tables/public/wager_entries.md) | table | sim | 3 | 10 | não |  |
| [public.wager_integrity_review_events](tables/public/wager_integrity_review_events.md) | table | sim | 1 | 11 | não |  |
| [public.wager_integrity_reviews](tables/public/wager_integrity_reviews.md) | table | sim | 2 | 10 | não |  |
| [public.wager_questions](tables/public/wager_questions.md) | table | sim | 3 | 13 | não |  |
| [public.webauthn_challenges](tables/public/webauthn_challenges.md) | table | sim | 1 | 6 | não |  |
| [public.webauthn_credentials](tables/public/webauthn_credentials.md) | table | sim | 4 | 12 | não |  |
| [public.webhook_delivery_logs](tables/public/webhook_delivery_logs.md) | table | sim | 1 | 11 | não |  |
| [public.webhook_idempotency](tables/public/webhook_idempotency.md) | table | sim | 1 | 7 | não |  |
| [public.webhook_subscriptions](tables/public/webhook_subscriptions.md) | table | sim | 1 | 16 | não |  |
| [public.weekly_challenges](tables/public/weekly_challenges.md) | table | sim | 4 | 15 | não |  |
| [public.zapp_grupos_trabalho](tables/public/zapp_grupos_trabalho.md) | table | sim | 4 | 9 | não | Grupos de WhatsApp de trabalho da Promo Brindes (JID ...@g.us) enderecados pelo Zapp Web V2. |
| [public.zapp_mensagens](tables/public/zapp_mensagens.md) | table | sim | 2 | 17 | não | Pedido e resposta de cada mensagem enviada ao colaborador pelo Zapp Web V2 (log/outbox). |
