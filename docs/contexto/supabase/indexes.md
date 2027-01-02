# Índices

Uso e tamanho em `stats.md`.

| tabela | índice | método | colunas | único | válido | predicado |
|---|---|---|---|---|---|---|
| _internal.dispatch_config | dispatch_config_pkey | btree | key | sim | sim |  |
| _internal.migration_log | migration_log_pkey | btree | versao | sim | sim |  |
| copilot.plan_status | plan_status_pkey | btree | plan, stage | sim | sim |  |
| public.achievements | achievements_key_key | btree | key | sim | sim |  |
| public.achievements | achievements_pkey | btree | id | sim | sim |  |
| public.achievements | idx_achievements_fts | gin |  | não | sim |  |
| public.achievements | idx_achievements_name_trgm | gin | name | não | sim |  |
| public.action_plan_items | action_plan_items_pkey | btree | id | sim | sim |  |
| public.action_plan_items | idx_action_plan_items_plan | btree | plan_id | não | sim |  |
| public.action_plan_updates | action_plan_updates_pkey | btree | id | sim | sim |  |
| public.action_plan_updates | idx_action_plan_updates_plan_id | btree | plan_id | não | sim |  |
| public.action_plans | action_plans_pkey | btree | id | sim | sim |  |
| public.action_plans | idx_action_plans_department_id | btree | department_id | não | sim |  |
| public.action_plans | idx_action_plans_factor | btree | engagement_factor_id | não | sim | `(engagement_factor_id IS NOT NULL)` |
| public.action_plans | idx_action_plans_nr1_category | btree | nr1_category_id | não | sim | `(nr1_category_id IS NOT NULL)` |
| public.action_plans | idx_action_plans_opinion_unique | btree | opinion_id | sim | sim | `(opinion_id IS NOT NULL)` |
| public.action_plans | idx_action_plans_owner | btree | owner_id | não | sim |  |
| public.action_plans | idx_action_plans_related_survey_id | btree | related_survey_id | não | sim |  |
| public.action_plans | idx_action_plans_status | btree | status | não | sim |  |
| public.activity_comments | activity_comments_pkey | btree | id | sim | sim |  |
| public.activity_reactions | activity_reactions_activity_id_user_id_emoji_key | btree | activity_id, user_id, emoji | sim | sim |  |
| public.activity_reactions | activity_reactions_pkey | btree | id | sim | sim |  |
| public.ai_coach_messages | ai_coach_messages_pkey | btree | id | sim | sim |  |
| public.ai_coach_messages | idx_ai_coach_messages_created_at | btree | user_id, created_at | não | sim |  |
| public.ai_coach_messages | idx_ai_coach_messages_user_id | btree | user_id | não | sim |  |
| public.ai_course_jobs | ai_course_jobs_pkey | btree | id | sim | sim |  |
| public.ai_course_jobs | idx_ai_course_jobs_generated_trail_id | btree | generated_trail_id | não | sim |  |
| public.ai_course_jobs | idx_ai_course_jobs_status | btree | status | não | sim | `(status = ANY (ARRAY['pending'::text, 'processing'::text]))` |
| public.ai_course_jobs | idx_ai_course_jobs_user | btree | user_id, created_at | não | sim |  |
| public.announcement_reactions | announcement_reactions_announcement_id_user_id_emoji_key | btree | announcement_id, user_id, emoji | sim | sim |  |
| public.announcement_reactions | announcement_reactions_pkey | btree | id | sim | sim |  |
| public.announcement_reads | announcement_reads_announcement_id_user_id_key | btree | announcement_id, user_id | sim | sim |  |
| public.announcement_reads | announcement_reads_pkey | btree | id | sim | sim |  |
| public.announcements | announcements_pkey | btree | id | sim | sim |  |
| public.announcements | idx_announcements_author_id | btree | author_id | não | sim |  |
| public.announcements | idx_announcements_department_id | btree | department_id | não | sim |  |
| public.announcements | idx_announcements_fts | gin |  | não | sim |  |
| public.announcements | idx_announcements_title_trgm | gin | title | não | sim |  |
| public.api_request_logs | api_request_logs_pkey | btree | id | sim | sim |  |
| public.api_request_logs | idx_api_request_logs_api_key_id | btree | api_key_id | não | sim |  |
| public.atraso_pendente_do_gestor | atraso_pendente_do_gestor_idx | btree | sistema, tarefa_dono_id | sim | sim | `(tarefa_dono_id IS NOT NULL)` |
| public.atraso_pendente_do_gestor | atraso_pendente_do_gestor_pkey | btree | id | sim | sim |  |
| public.attendance_records | attendance_records_pkey | btree | id | sim | sim |  |
| public.attendance_records | attendance_records_usuario_dia_uniq | btree | user_id | sim | sim |  |
| public.attendance_records | idx_attendance_user_checkin | btree | user_id, check_in | não | sim |  |
| public.attendance_settings | attendance_settings_pkey | btree | id | sim | sim |  |
| public.attendance_settings | idx_attendance_settings_department_id | btree | department_id | não | sim |  |
| public.attendance_streaks | attendance_streaks_pkey | btree | id | sim | sim |  |
| public.attendance_streaks | attendance_streaks_user_id_key | btree | user_id | sim | sim |  |
| public.auction_admin_events | auction_admin_events_pkey | btree | id | sim | sim |  |
| public.auction_admin_events | idx_auction_admin_events_auction | btree | auction_id, created_at | não | sim |  |
| public.auction_admin_events | idx_auction_admin_events_created | btree | created_at | não | sim |  |
| public.auction_bids | auction_bids_auction_id_user_id_key | btree | auction_id, user_id | sim | sim |  |
| public.auction_bids | auction_bids_dedupe_key_key | btree | dedupe_key | sim | sim |  |
| public.auction_bids | auction_bids_pkey | btree | id | sim | sim |  |
| public.auction_bids | idx_auction_bids_auction | btree | auction_id, created_at | não | sim |  |
| public.auction_bids | idx_auction_bids_auction_amount | btree | auction_id, amount, created_at | não | sim |  |
| public.auction_bids | idx_auction_bids_dedupe | btree | auction_id, user_id, dedupe_key | sim | sim | `(dedupe_key IS NOT NULL)` |
| public.auctions | auctions_pkey | btree | id | sim | sim |  |
| public.auctions | idx_auctions_reward | btree | reward_id | não | sim |  |
| public.auctions | idx_auctions_status_ends | btree | status, ends_at | não | sim |  |
| public.audit_logs | audit_logs_pkey | btree | id | sim | sim |  |
| public.audit_logs | idx_audit_logs_action | btree | action | não | sim |  |
| public.audit_logs | idx_audit_logs_created_at | btree | created_at | não | sim |  |
| public.audit_logs | idx_audit_logs_entity | btree | entity_type, entity_id | não | sim |  |
| public.audit_logs | idx_audit_logs_user_id | btree | user_id | não | sim |  |
| public.avatar_items | avatar_items_pkey | btree | id | sim | sim |  |
| public.bingo_board_tasks | bingo_board_tasks_pkey | btree | id | sim | sim |  |
| public.bingo_board_tasks | idx_bingo_board_tasks | btree | board_id, order_index | não | sim |  |
| public.bingo_boards | bingo_boards_pkey | btree | id | sim | sim |  |
| public.bingo_cards | bingo_cards_pkey | btree | id | sim | sim |  |
| public.bingo_cards | bingo_cards_unique | btree | board_id, user_id | sim | sim |  |
| public.bingo_cards | idx_bingo_cards_user | btree | user_id, created_at | não | sim |  |
| public.bingo_marks | bingo_marks_pkey | btree | id | sim | sim |  |
| public.bingo_marks | bingo_marks_unique_cell | btree | card_id, position | sim | sim |  |
| public.bingo_marks | idx_bingo_marks_card | btree | card_id | não | sim |  |
| public.blocked_ips | blocked_ips_ip_address_key | btree | ip_address | sim | sim |  |
| public.blocked_ips | blocked_ips_pkey | btree | id | sim | sim |  |
| public.blocked_ips | idx_blocked_ips_blocked_by | btree | blocked_by | não | sim |  |
| public.blocked_ips | idx_blocked_ips_expires | btree | expires_at | não | sim | `(expires_at IS NOT NULL)` |
| public.blocked_ips | idx_blocked_ips_ip_expires | btree | ip_address, expires_at | não | sim |  |
| public.board_moves | board_moves_dedupe | btree | dedupe_key | sim | sim |  |
| public.board_moves | board_moves_pkey | btree | id | sim | sim |  |
| public.board_moves | idx_board_moves_trail_challenge | btree | trail_id, tile_type, created_at | não | sim | `(tile_type = 'challenge'::text)` |
| public.board_moves | idx_board_moves_trail_user | btree | trail_id, user_id, created_at | não | sim |  |
| public.board_player_states | board_player_states_pkey | btree | id | sim | sim |  |
| public.board_player_states | board_player_states_unique | btree | trail_id, user_id | sim | sim |  |
| public.board_player_states | idx_board_player_states | btree | trail_id, position | não | sim |  |
| public.board_player_states | idx_board_player_states_blocked | btree | blocked_at | não | sim | `(blocked_challenge_id IS NOT NULL)` |
| public.board_player_states | idx_board_player_states_trail_rank | btree | trail_id, position, xp, coins | não | sim |  |
| public.board_player_states | idx_board_player_states_user | btree | user_id | não | sim |  |
| public.board_tiles | board_tiles_pkey | btree | id | sim | sim |  |
| public.board_tiles | board_tiles_unique | btree | trail_id, position | sim | sim |  |
| public.board_tiles | idx_board_tiles | btree | trail_id, position | não | sim |  |
| public.board_trails | board_trails_pkey | btree | id | sim | sim |  |
| public.boss_battle_damage | boss_battle_damage_battle_id_dedupe_key_key | btree | battle_id, dedupe_key | sim | sim |  |
| public.boss_battle_damage | boss_battle_damage_dedupe | btree | dedupe_key | sim | sim |  |
| public.boss_battle_damage | boss_battle_damage_pkey | btree | id | sim | sim |  |
| public.boss_battle_damage | idx_boss_battle_damage_user | btree | user_id, battle_id | não | sim |  |
| public.boss_battle_damage | idx_boss_damage_battle_created | btree | battle_id, created_at | não | sim |  |
| public.boss_battle_damage | idx_boss_damage_battle_user | btree | battle_id, user_id | não | sim |  |
| public.boss_battle_rewards | boss_battle_rewards_pkey | btree | id | sim | sim |  |
| public.boss_battle_rewards | boss_battle_rewards_unique | btree | battle_id, user_id | sim | sim |  |
| public.boss_battle_rewards | idx_boss_battle_rewards | btree | battle_id | não | sim |  |
| public.boss_battles | boss_battles_pkey | btree | id | sim | sim |  |
| public.boss_battles | idx_boss_battles_department | btree | department_id, status | não | sim |  |
| public.boss_battles | idx_boss_battles_status | btree | status, ends_at | não | sim |  |
| public.boss_win_rate_goals | boss_win_rate_goals_department_key | btree | department_id | sim | sim | `(department_id IS NOT NULL)` |
| public.boss_win_rate_goals | boss_win_rate_goals_global_key | btree |  | sim | sim | `(department_id IS NULL)` |
| public.boss_win_rate_goals | boss_win_rate_goals_pkey | btree | id | sim | sim |  |
| public.campaign_participants | campaign_participants_pkey | btree | id | sim | sim |  |
| public.campaign_participants | campaign_participants_unique | btree | campaign_id, user_id | sim | sim |  |
| public.campaign_participants | idx_campaign_participants_campaign | btree | campaign_id, rank_position | não | sim |  |
| public.campaign_participants | idx_campaign_participants_user | btree | user_id | não | sim |  |
| public.campaign_progress_events | campaign_progress_events_pkey | btree | id | sim | sim |  |
| public.campaign_progress_events | idx_campaign_progress_events_campaign | btree | campaign_id, created_at | não | sim |  |
| public.campaign_progress_events | idx_campaign_progress_events_user | btree | user_id, created_at | não | sim |  |
| public.campaign_result_imports | campaign_result_imports_pkey | btree | id | sim | sim |  |
| public.campaign_result_imports | idx_campaign_result_imports_campaign | btree | campaign_id, created_at | não | sim |  |
| public.campaign_result_rows | campaign_result_rows_dedupe_unique | btree | dedupe_key | sim | sim |  |
| public.campaign_result_rows | campaign_result_rows_pkey | btree | id | sim | sim |  |
| public.campaign_result_rows | idx_campaign_result_rows_campaign_status | btree | campaign_id, status | não | sim |  |
| public.campaign_result_rows | idx_campaign_result_rows_import | btree | import_id, row_number | não | sim |  |
| public.campaign_result_rows | uniq_campaign_result_rows_dedupe | btree | campaign_id, dedupe_key | sim | sim | `(status = ANY (ARRAY['valid'::text, 'applied'::text]))` |
| public.campaign_team_members | campaign_team_members_pkey | btree | id | sim | sim |  |
| public.campaign_team_members | campaign_team_members_unique_per_campaign | btree | campaign_id, user_id | sim | sim |  |
| public.campaign_team_members | idx_campaign_team_members_team | btree | team_id | não | sim |  |
| public.campaign_team_members | idx_campaign_team_members_user | btree | campaign_id, user_id | não | sim |  |
| public.campaign_team_split_batches | campaign_team_split_batches_pkey | btree | id | sim | sim |  |
| public.campaign_team_split_batches | idx_team_split_batches_campaign | btree | campaign_id, created_at | não | sim |  |
| public.campaign_team_split_entries | campaign_team_split_entries_pkey | btree | id | sim | sim |  |
| public.campaign_team_split_entries | idx_campaign_team_split_entries | btree | batch_id, user_id | não | sim |  |
| public.campaign_team_split_entries | idx_team_split_entries_batch | btree | batch_id | não | sim |  |
| public.campaign_team_split_entries | idx_team_split_entries_campaign | btree | campaign_id, created_at | não | sim |  |
| public.campaign_team_split_entries | idx_team_split_entries_user | btree | user_id, created_at | não | sim |  |
| public.campaign_teams | campaign_teams_name_unique | btree | campaign_id, name | sim | sim |  |
| public.campaign_teams | campaign_teams_pkey | btree | id | sim | sim |  |
| public.campaign_teams | idx_campaign_teams | btree | campaign_id, rank_position | não | sim |  |
| public.campaign_teams | idx_campaign_teams_campaign | btree | campaign_id | não | sim |  |
| public.campaign_teams | idx_campaign_teams_department | btree | department_id | não | sim |  |
| public.card_definitions | card_definitions_code_key | btree | code | sim | sim |  |
| public.card_definitions | card_definitions_pkey | btree | id | sim | sim |  |
| public.card_definitions | idx_card_definitions_active | btree | is_active, rarity | não | sim |  |
| public.card_definitions | idx_card_definitions_set_code | btree | set_code, rarity | não | sim |  |
| public.card_packs | card_packs_dedupe_unique | btree | dedupe_key | sim | sim |  |
| public.card_packs | card_packs_pkey | btree | id | sim | sim |  |
| public.card_packs | card_packs_user_id_dedupe_key_key | btree | user_id, dedupe_key | sim | sim |  |
| public.card_packs | idx_card_packs_user_status | btree | user_id, status, created_at | não | sim |  |
| public.card_set_claims | card_set_claims_dedupe_unique | btree | dedupe_key | sim | sim |  |
| public.card_set_claims | card_set_claims_pkey | btree | id | sim | sim |  |
| public.card_set_claims | card_set_claims_unique | btree | user_id, set_code, milestone | sim | sim |  |
| public.card_set_claims | idx_card_set_claims_user | btree | user_id, set_code | não | sim |  |
| public.card_trades | card_trades_pkey | btree | id | sim | sim |  |
| public.card_trades | idx_card_trades_proposer | btree | proposer_id, status, created_at | não | sim |  |
| public.card_trades | idx_card_trades_responder | btree | responder_id, status, created_at | não | sim |  |
| public.celebrations | celebrations_pkey | btree | id | sim | sim |  |
| public.celebrations | celebrations_user_tipo_dia_key | btree | user_id, celebration_type, celebration_date | sim | sim |  |
| public.celebrations | idx_celebrations_user_id | btree | user_id | não | sim |  |
| public.certifications | certifications_pkey | btree | id | sim | sim |  |
| public.certifications | idx_certifications_department_id | btree | department_id | não | sim |  |
| public.certifications | idx_certifications_trail_id | btree | trail_id | não | sim |  |
| public.challenge_templates | challenge_templates_pkey | btree | id | sim | sim |  |
| public.challenge_templates | challenge_templates_unique | btree | type, title | sim | sim |  |
| public.checkin_templates | checkin_templates_pkey | btree | id | sim | sim |  |
| public.checkins | checkins_pkey | btree | id | sim | sim |  |
| public.checkins | idx_checkins_template_id | btree | template_id | não | sim |  |
| public.climate_benchmarks | climate_benchmarks_pkey | btree | id | sim | sim |  |
| public.climate_benchmarks | climate_benchmarks_scope_uidx | btree | pillar, industry, company_size, region, period | sim | sim |  |
| public.climate_benchmarks | idx_climate_benchmarks_segment | btree | region, industry, company_size, pillar, period | não | sim |  |
| public.climate_pillar_scores | climate_pillar_scores_global_key | btree | survey_id, pillar | sim | sim | `(department_id IS NULL)` |
| public.climate_pillar_scores | climate_pillar_scores_pkey | btree | id | sim | sim |  |
| public.climate_pillar_scores | climate_pillar_scores_survey_id_department_id_pillar_key | btree | survey_id, department_id, pillar | sim | sim |  |
| public.climate_pillar_scores | idx_climate_pillar_scores_department_id | btree | department_id | não | sim |  |
| public.climate_pillar_scores | idx_climate_pillar_scores_survey | btree | survey_id | não | sim |  |
| public.climate_question_answers | climate_question_answers_pkey | btree | id | sim | sim |  |
| public.climate_question_answers | idx_climate_question_answers_question_id | btree | question_id | não | sim |  |
| public.climate_question_answers | idx_climate_question_answers_response_id | btree | response_id | não | sim |  |
| public.climate_survey_questions | climate_survey_questions_pkey | btree | id | sim | sim |  |
| public.climate_survey_questions | idx_climate_survey_questions_survey | btree | survey_id | não | sim |  |
| public.climate_survey_responses | climate_survey_responses_pkey | btree | id | sim | sim |  |
| public.climate_survey_responses | climate_survey_responses_survey_user_key | btree | survey_id, user_id | sim | sim |  |
| public.climate_survey_responses | idx_climate_survey_responses_survey | btree | survey_id | não | sim |  |
| public.climate_survey_responses | idx_climate_survey_responses_user | btree | user_id | não | sim |  |
| public.climate_surveys | climate_surveys_pkey | btree | id | sim | sim |  |
| public.climate_surveys | idx_climate_surveys_dates | btree | starts_at, ends_at | não | sim |  |
| public.climate_surveys | idx_climate_surveys_department_id | btree | department_id | não | sim |  |
| public.climate_surveys | idx_climate_surveys_status | btree | status | não | sim |  |
| public.colaborador_grupo_suprimento | colaborador_grupo_suprimento_pkey | btree | usuario_id | sim | sim |  |
| public.colaborador_vinculo | colaborador_vinculo_pkey | btree | dp_colaborador_id | sim | sim |  |
| public.colaborador_vinculo | colaborador_vinculo_user_idx | btree | user_id | não | sim |  |
| public.colaboradores_sem_conta | colaboradores_sem_conta_departamento_idx | btree | departamento_id | não | sim | `ativo` |
| public.colaboradores_sem_conta | colaboradores_sem_conta_dp_colaborador_id_key | btree | dp_colaborador_id | sim | sim |  |
| public.colaboradores_sem_conta | colaboradores_sem_conta_email_idx | btree |  | sim | sim |  |
| public.colaboradores_sem_conta | colaboradores_sem_conta_pkey | btree | id | sim | sim |  |
| public.competencies | competencies_pkey | btree | id | sim | sim |  |
| public.competencies | idx_competencies_dept | btree | department_id | não | sim |  |
| public.cron_job_watch_baseline | cron_job_watch_baseline_pkey | btree | jobname | sim | sim |  |
| public.custom_badges | custom_badges_pkey | btree | id | sim | sim |  |
| public.custom_badges | idx_custom_badges_theme | btree | theme_id | não | sim |  |
| public.custom_quests | custom_quests_pkey | btree | id | sim | sim |  |
| public.custom_quests | idx_custom_quests_department | btree | department_id | não | sim |  |
| public.custom_quests | idx_custom_quests_status | btree | status | não | sim |  |
| public.custom_ranks | custom_ranks_pkey | btree | id | sim | sim |  |
| public.custom_ranks | idx_custom_ranks_theme | btree | theme_id | não | sim |  |
| public.custom_titles | custom_titles_pkey | btree | id | sim | sim |  |
| public.custom_titles | idx_custom_titles_theme | btree | theme_id | não | sim |  |
| public.demographic_attributes | demographic_attributes_pkey | btree | id | sim | sim |  |
| public.department_missions | department_missions_pkey | btree | id | sim | sim |  |
| public.department_missions | idx_department_missions_department_id | btree | department_id | não | sim |  |
| public.department_rankings | department_rankings_department_id_user_id_period_type_perio_key | btree | department_id, user_id, period_type, period_start | sim | sim |  |
| public.department_rankings | department_rankings_pkey | btree | id | sim | sim |  |
| public.department_war_contributions | department_war_contributions_pkey | btree | id | sim | sim |  |
| public.department_war_contributions | department_war_contributions_war_id_dedupe_key_key | btree | war_id, dedupe_key | sim | sim |  |
| public.department_war_contributions | dept_war_contributions_dedupe | btree | dedupe_key | sim | sim |  |
| public.department_war_contributions | idx_dept_war_contributions_war | btree | war_id, department_id | não | sim |  |
| public.department_war_contributions | idx_war_contrib_feed | btree | war_id, created_at | não | sim |  |
| public.department_war_contributions | idx_war_contrib_user | btree | war_id, user_id | não | sim |  |
| public.department_war_departments | department_war_departments_pkey | btree | id | sim | sim |  |
| public.department_war_departments | dept_war_departments_unique | btree | war_id, department_id | sim | sim |  |
| public.department_war_departments | idx_war_departments_war | btree | war_id | não | sim |  |
| public.department_war_metrics | department_war_metrics_pkey | btree | id | sim | sim |  |
| public.department_war_metrics | dept_war_metrics_unique | btree | war_id, metric_key | sim | sim |  |
| public.department_war_metrics | idx_war_metrics_war | btree | war_id | não | sim |  |
| public.department_war_results | department_war_results_pkey | btree | id | sim | sim |  |
| public.department_war_results | dept_war_results_unique | btree | war_id, department_id | sim | sim |  |
| public.department_war_results | idx_war_results_war | btree | war_id, position | não | sim |  |
| public.department_wars | department_wars_pkey | btree | id | sim | sim |  |
| public.department_wars | idx_department_wars_running | btree | status, starts_at, ends_at | não | sim | `(status = 'running'::text)` |
| public.department_wars | idx_department_wars_status_ends_at | btree | status, ends_at | não | sim |  |
| public.departments | departments_pkey | btree | id | sim | sim |  |
| public.departments | idx_departments_fts | gin |  | não | sim |  |
| public.departments | idx_departments_name_btree | btree | name | não | sim |  |
| public.departments | idx_departments_name_trgm | gin | name | não | sim |  |
| public.development_plan_actions | development_plan_actions_pkey | btree | id | sim | sim |  |
| public.development_plan_actions | idx_development_plan_actions_competency_id | btree | competency_id | não | sim |  |
| public.development_plan_actions | idx_plan_actions_plan | btree | plan_id | não | sim |  |
| public.development_plan_actions | idx_plan_actions_status | btree | status | não | sim |  |
| public.development_plans | development_plans_pkey | btree | id | sim | sim |  |
| public.development_plans | idx_development_plans_created_by | btree | created_by | não | sim |  |
| public.development_plans | idx_development_plans_linked_feedback_id | btree | linked_feedback_id | não | sim |  |
| public.development_plans | idx_development_plans_linked_nine_box_id | btree | linked_nine_box_id | não | sim |  |
| public.development_plans | idx_development_plans_status | btree | status | não | sim |  |
| public.development_plans | idx_development_plans_user | btree | user_id | não | sim |  |
| public.direct_duels | direct_duels_pkey | btree | id | sim | sim |  |
| public.economy_grants | economy_grants_pkey | btree | id | sim | sim |  |
| public.economy_grants | economy_grants_user_id_kind_source_id_credit_key | btree | user_id, kind, source_id, credit | sim | sim |  |
| public.economy_grants | economy_grants_user_xp_semana_idx | btree | user_id, created_at | não | sim | `(credit = 'xp'::text)` |
| public.engagement_action_playbooks | engagement_action_playbooks_pkey | btree | id | sim | sim |  |
| public.engagement_action_playbooks | idx_engagement_action_playbooks_pillar | btree | pillar, is_active | não | sim |  |
| public.engagement_action_playbooks | idx_playbooks_pillar | btree | pillar, order_index | não | sim |  |
| public.engagement_action_playbooks | uq_playbooks_pillar_title | btree | pillar, title | sim | sim |  |
| public.engagement_answers | engagement_answers_pkey | btree | id | sim | sim |  |
| public.engagement_answers | engagement_answers_unique | btree | cycle_id, question_id, user_id | sim | sim |  |
| public.engagement_answers | idx_eanswers_answered_at | btree | answered_at | não | sim |  |
| public.engagement_answers | idx_eanswers_cycle | btree | cycle_id | não | sim |  |
| public.engagement_answers | idx_eanswers_dept_date | btree | department_id, answered_at | não | sim |  |
| public.engagement_answers | idx_eanswers_question | btree | question_id | não | sim |  |
| public.engagement_answers | idx_eanswers_user_question | btree | user_id, question_id | não | sim |  |
| public.engagement_answers | idx_engagement_answers_cycle | btree | cycle_id, department_id | não | sim |  |
| public.engagement_cycles | engagement_cycles_pkey | btree | id | sim | sim |  |
| public.engagement_cycles | idx_ecycles_status | btree | status, ends_at | não | sim |  |
| public.engagement_cycles | idx_engagement_cycles_status | btree | status, ends_at | não | sim |  |
| public.engagement_factors | engagement_factors_key_key | btree | key | sim | sim |  |
| public.engagement_factors | engagement_factors_pkey | btree | id | sim | sim |  |
| public.engagement_factors | idx_engagement_factors_pillar | btree | pillar | não | sim |  |
| public.engagement_question_assignments | engagement_question_assignments_pkey | btree | id | sim | sim |  |
| public.engagement_question_assignments | engagement_question_assignments_unique | btree | cycle_id, user_id, question_id | sim | sim |  |
| public.engagement_question_assignments | idx_engagement_question_assignments_cycle_user | btree | cycle_id, user_id | não | sim |  |
| public.engagement_question_assignments | idx_eqa_pending | btree | user_id | não | sim | `(answered_at IS NULL)` |
| public.engagement_question_assignments | idx_eqa_user_cycle | btree | user_id, cycle_id | não | sim |  |
| public.engagement_question_pool | engagement_question_pool_code_key | btree | code | sim | sim |  |
| public.engagement_question_pool | engagement_question_pool_pkey | btree | id | sim | sim |  |
| public.engagement_question_pool | idx_engagement_question_pool_pillar | btree | pillar, is_active | não | sim |  |
| public.engagement_question_pool | idx_eqp_active | btree | is_active | não | sim | `is_active` |
| public.engagement_question_pool | idx_eqp_factor | btree | factor_id | não | sim |  |
| public.engagement_question_pool | idx_eqp_pillar | btree | pillar | não | sim |  |
| public.engagement_snapshots | engagement_snapshots_department_id_snapshot_date_period_typ_key | btree | department_id, snapshot_date, period_type | sim | sim |  |
| public.engagement_snapshots | engagement_snapshots_pkey | btree | id | sim | sim |  |
| public.engagement_snapshots | idx_engagement_snapshots_date | btree | snapshot_date | não | sim |  |
| public.enps_responses | enps_responses_pkey | btree | id | sim | sim |  |
| public.enps_responses | enps_responses_survey_id_user_id_key | btree | survey_id, user_id | sim | sim |  |
| public.enps_responses | idx_enps_responses_survey | btree | survey_id | não | sim |  |
| public.enps_responses | idx_enps_responses_user_id | btree | user_id | não | sim |  |
| public.enps_surveys | enps_surveys_pkey | btree | id | sim | sim |  |
| public.enps_surveys | idx_enps_surveys_created_by | btree | created_by | não | sim |  |
| public.enps_surveys | idx_enps_surveys_department_id | btree | department_id | não | sim |  |
| public.enps_surveys | idx_enps_surveys_status | btree | status | não | sim |  |
| public.entity_versions | entity_versions_pkey | btree | id | sim | sim |  |
| public.entity_versions | idx_versions_date | btree | changed_at | não | sim |  |
| public.entity_versions | idx_versions_entity | btree | entity_type, entity_id | não | sim |  |
| public.entity_versions | unique_entity_version | btree | entity_type, entity_id, version_number | sim | sim |  |
| public.evento_inbox | evento_inbox_pkey | btree | evento_id | sim | sim |  |
| public.evento_inbox | evento_inbox_tipo_idx | btree | tipo, recebido_em | não | sim |  |
| public.executive_monthly_reports | executive_monthly_reports_period_year_period_month_key | btree | period_year, period_month | sim | sim |  |
| public.executive_monthly_reports | executive_monthly_reports_pkey | btree | id | sim | sim |  |
| public.executive_monthly_reports | idx_exec_reports_period | btree | period_year, period_month | não | sim |  |
| public.external_api_keys | external_api_keys_api_key_key | btree | api_key | sim | sim |  |
| public.external_api_keys | external_api_keys_pkey | btree | id | sim | sim |  |
| public.external_tasks | external_tasks_dono_idx | btree | tarefa_dono_id | sim | sim | `(tarefa_dono_id IS NOT NULL)` |
| public.external_tasks | external_tasks_external_system_external_id_key | btree | external_system, external_id | sim | sim |  |
| public.external_tasks | external_tasks_pkey | btree | id | sim | sim |  |
| public.external_tasks | idx_external_tasks_api_key_id | btree | api_key_id | não | sim |  |
| public.external_tasks | idx_external_tasks_status | btree | status | não | sim |  |
| public.extrato_pontos | extrato_pontos_pkey | btree | id | sim | sim |  |
| public.extrato_pontos | extrato_pontos_um_estorno_por_origem | btree | estorna_id | sim | sim | `(estorna_id IS NOT NULL)` |
| public.extrato_pontos | extrato_pontos_user_idx | btree | user_id, criado_em | não | sim |  |
| public.feedback_cycles | feedback_cycles_pkey | btree | id | sim | sim |  |
| public.feedback_cycles | idx_feedback_cycles_department_id | btree | department_id | não | sim |  |
| public.feedback_evaluations | feedback_evaluations_pkey | btree | id | sim | sim |  |
| public.feedback_evaluations | idx_feedback_evaluations_cycle_id | btree | cycle_id | não | sim |  |
| public.feedback_questions | feedback_questions_pkey | btree | id | sim | sim |  |
| public.feedback_questions | idx_feedback_questions_competency_id | btree | competency_id | não | sim |  |
| public.feedback_questions | idx_feedback_questions_cycle_id | btree | cycle_id | não | sim |  |
| public.feedback_requests | feedback_requests_pkey | btree | id | sim | sim |  |
| public.feedback_requests | idx_feedback_requests_cycle_id | btree | cycle_id | não | sim |  |
| public.feedback_responses | feedback_responses_pkey | btree | id | sim | sim |  |
| public.feedback_responses | idx_feedback_responses_request_id | btree | request_id | não | sim |  |
| public.feedback_results | feedback_results_pkey | btree | id | sim | sim |  |
| public.feedback_results | idx_feedback_results_competency_id | btree | competency_id | não | sim |  |
| public.feedback_results | idx_feedback_results_cycle_id | btree | cycle_id | não | sim |  |
| public.gamification_themes | gamification_themes_department_id_key | btree | department_id | sim | sim |  |
| public.gamification_themes | gamification_themes_pkey | btree | id | sim | sim |  |
| public.geo_access_logs | geo_access_logs_pkey | btree | id | sim | sim |  |
| public.geo_access_logs | idx_geo_access_logs_allowed | btree | was_allowed | não | sim |  |
| public.geo_access_logs | idx_geo_access_logs_country | btree | country_code | não | sim |  |
| public.geo_access_logs | idx_geo_access_logs_created | btree | created_at | não | sim |  |
| public.geo_access_logs | idx_geo_access_logs_user_id | btree | user_id | não | sim |  |
| public.geo_allowed_countries | geo_allowed_countries_country_code_key | btree | country_code | sim | sim |  |
| public.geo_allowed_countries | geo_allowed_countries_pkey | btree | id | sim | sim |  |
| public.geo_allowed_countries | idx_geo_allowed_countries_active | btree | is_active | não | sim |  |
| public.geo_allowed_countries | idx_geo_allowed_countries_created_by | btree | created_by | não | sim |  |
| public.geo_blocking_rules | geo_blocking_rules_country_code_key | btree | country_code | sim | sim |  |
| public.geo_blocking_rules | geo_blocking_rules_pkey | btree | id | sim | sim |  |
| public.geo_blocking_rules | idx_geo_blocking_rules_allowed | btree | is_allowed | não | sim |  |
| public.geo_blocking_rules | idx_geo_blocking_rules_created_by | btree | created_by | não | sim |  |
| public.geo_settings | geo_settings_pkey | btree | id | sim | sim |  |
| public.geo_settings | idx_geo_settings_updated_by | btree | updated_by | não | sim |  |
| public.goal_templates | goal_templates_pkey | btree | id | sim | sim |  |
| public.goal_updates | goal_updates_pkey | btree | id | sim | sim |  |
| public.goal_updates | idx_goal_updates_goal_id | btree | goal_id | não | sim |  |
| public.goal_updates | idx_goal_updates_key_result_id | btree | key_result_id | não | sim |  |
| public.goals | goals_pkey | btree | id | sim | sim |  |
| public.goals | idx_goals_department_id | btree | department_id | não | sim |  |
| public.indicadores_360_chaves | indicadores_360_chaves_chave_hash_key | btree | chave_hash | sim | sim |  |
| public.indicadores_360_chaves | indicadores_360_chaves_pkey | btree | id | sim | sim |  |
| public.ip_access_logs | idx_ip_access_logs_user_id | btree | user_id | não | sim |  |
| public.ip_access_logs | ip_access_logs_pkey | btree | id | sim | sim |  |
| public.ip_whitelist | idx_ip_whitelist_active | btree | is_active | não | sim | `(is_active = true)` |
| public.ip_whitelist | idx_ip_whitelist_created_by | btree | created_by | não | sim |  |
| public.ip_whitelist | ip_whitelist_ip_address_key | btree | ip_address | sim | sim |  |
| public.ip_whitelist | ip_whitelist_pkey | btree | id | sim | sim |  |
| public.key_results | idx_key_results_goal_id | btree | goal_id | não | sim |  |
| public.key_results | key_results_pkey | btree | id | sim | sim |  |
| public.kudos | idx_kudos_badge_id | btree | badge_id | não | sim |  |
| public.kudos | idx_kudos_created_at | btree | created_at | não | sim |  |
| public.kudos | idx_kudos_from_user | btree | from_user_id | não | sim |  |
| public.kudos | idx_kudos_to_user | btree | to_user_id | não | sim |  |
| public.kudos | kudos_pkey | btree | id | sim | sim |  |
| public.kudos_badges | kudos_badges_pkey | btree | id | sim | sim |  |
| public.leaderboard_cache | idx_leaderboard_cache_dept | btree | department_id, dept_rank | não | sim |  |
| public.leaderboard_cache | idx_leaderboard_cache_level | btree | level, xp | não | sim |  |
| public.leaderboard_cache | idx_leaderboard_cache_user | btree | user_id | sim | sim |  |
| public.leaderboard_cache | idx_leaderboard_cache_xp | btree | xp, global_rank | não | sim |  |
| public.league_history | idx_league_history_from_league_id | btree | from_league_id | não | sim |  |
| public.league_history | idx_league_history_to_league_id | btree | to_league_id | não | sim |  |
| public.league_history | idx_league_history_user_created | btree | user_id, created_at | não | sim |  |
| public.league_history | league_history_pkey | btree | id | sim | sim |  |
| public.leagues | idx_leagues_department | btree | department_id | não | sim |  |
| public.leagues | idx_leagues_theme_id | btree | theme_id | não | sim |  |
| public.leagues | leagues_pkey | btree | id | sim | sim |  |
| public.leagues | leagues_tier_key | btree | tier | sim | sim |  |
| public.learning_trails | idx_learning_trails_department_id | btree | department_id | não | sim |  |
| public.learning_trails | idx_learning_trails_fts | gin |  | não | sim |  |
| public.learning_trails | idx_learning_trails_title_trgm | gin | title | não | sim |  |
| public.learning_trails | learning_trails_pkey | btree | id | sim | sim |  |
| public.level_configs | idx_level_configs_rank_id | btree | rank_id | não | sim |  |
| public.level_configs | idx_level_configs_theme | btree | theme_id | não | sim |  |
| public.level_configs | level_configs_pkey | btree | id | sim | sim |  |
| public.level_configs | level_configs_theme_id_level_key | btree | theme_id, level | sim | sim |  |
| public.liberacoes_de_banco | liberacoes_de_banco_criado_em_idx | btree | criado_em | não | sim |  |
| public.liberacoes_de_banco | liberacoes_de_banco_pkey | btree | id | sim | sim |  |
| public.liberacoes_de_banco | liberacoes_de_banco_pr_commit_key | btree | pr_numero, commit_sha | sim | sim |  |
| public.lightning_quiz_answers | idx_lightning_quiz_answers_session | btree | session_id | não | sim |  |
| public.lightning_quiz_answers | lightning_answers_user_idx | btree | user_id, created_at | não | sim |  |
| public.lightning_quiz_answers | lightning_quiz_answers_pkey | btree | id | sim | sim |  |
| public.lightning_quiz_answers | lightning_quiz_answers_unique | btree | session_id, idx | sim | sim |  |
| public.lightning_quiz_questions | lightning_questions_active_idx | btree | is_active, difficulty | não | sim |  |
| public.lightning_quiz_questions | lightning_quiz_questions_pkey | btree | id | sim | sim |  |
| public.lightning_quiz_sessions | idx_lightning_quiz_sessions_user | btree | user_id, created_at | não | sim |  |
| public.lightning_quiz_sessions | lightning_quiz_sessions_dedupe | btree | dedupe_key | sim | sim |  |
| public.lightning_quiz_sessions | lightning_quiz_sessions_pkey | btree | id | sim | sim |  |
| public.lightning_quiz_sessions | lightning_sessions_user_dedupe_uidx | btree | user_id, dedupe_key | sim | sim |  |
| public.login_attempts | idx_login_attempts_created | btree | created_at | não | sim |  |
| public.login_attempts | idx_login_attempts_email | btree | email | não | sim |  |
| public.login_attempts | idx_login_attempts_email_created | btree | email, created_at | não | sim |  |
| public.login_attempts | idx_login_attempts_ip | btree | ip_address | não | sim |  |
| public.login_attempts | idx_login_attempts_ip_created | btree | ip_address, created_at | não | sim |  |
| public.login_attempts | login_attempts_pkey | btree | id | sim | sim |  |
| public.lucky_drop_claims | lucky_drop_claims_pkey | btree | id | sim | sim |  |
| public.lucky_drop_claims | lucky_drop_claims_user_created_idx | btree | user_id, created_at | não | sim |  |
| public.lucky_drop_claims | lucky_drop_claims_user_request_id_key | btree | user_id, request_id | sim | sim | `(request_id IS NOT NULL)` |
| public.lucky_wheel_payout_snapshots | lucky_wheel_payout_snapshots_pkey | btree | id | sim | sim |  |
| public.lucky_wheel_payout_snapshots | lucky_wheel_payout_snapshots_snapshot_date_key | btree | snapshot_date | sim | sim |  |
| public.lucky_wheel_prize_audit | idx_lucky_wheel_prize_audit_prize | btree | prize_id, changed_at | não | sim |  |
| public.lucky_wheel_prize_audit | lucky_wheel_prize_audit_changed_at_idx | btree | changed_at | não | sim |  |
| public.lucky_wheel_prize_audit | lucky_wheel_prize_audit_pkey | btree | id | sim | sim |  |
| public.lucky_wheel_prizes | lucky_wheel_prizes_active_idx | btree | is_active | não | sim | `is_active` |
| public.lucky_wheel_prizes | lucky_wheel_prizes_pkey | btree | id | sim | sim |  |
| public.lucky_wheel_settings | lucky_wheel_settings_pkey | btree | id | sim | sim |  |
| public.lucky_wheel_settings_audit | idx_lw_settings_audit_changed_at | btree | changed_at | não | sim |  |
| public.lucky_wheel_settings_audit | lucky_wheel_settings_audit_pkey | btree | id | sim | sim |  |
| public.lucky_wheel_spins | idx_lucky_wheel_spins_user | btree | user_id, spin_date | não | sim |  |
| public.lucky_wheel_spins | lucky_wheel_spins_dedupe_key_idx | btree | user_id, dedupe_key | sim | sim |  |
| public.lucky_wheel_spins | lucky_wheel_spins_dedupe_key_unique | btree | dedupe_key | sim | sim |  |
| public.lucky_wheel_spins | lucky_wheel_spins_one_per_day | btree | user_id, spin_date | sim | sim |  |
| public.lucky_wheel_spins | lucky_wheel_spins_pkey | btree | id | sim | sim |  |
| public.lucky_wheel_spins | lucky_wheel_spins_user_created_idx | btree | user_id, created_at | não | sim |  |
| public.lucky_wheel_whatif_snapshots | idx_lucky_wheel_whatif_snapshots | btree | current_window_start | não | sim |  |
| public.lucky_wheel_whatif_snapshots | idx_lucky_wheel_whatif_window | btree | current_window_end, created_at | não | sim |  |
| public.lucky_wheel_whatif_snapshots | lucky_wheel_whatif_signature_key | btree | signature | sim | sim |  |
| public.lucky_wheel_whatif_snapshots | lucky_wheel_whatif_snapshots_pkey | btree | id | sim | sim |  |
| public.memory_decks | memory_decks_pkey | btree | id | sim | sim |  |
| public.memory_pairs | idx_memory_pairs_deck | btree | deck_id | não | sim |  |
| public.memory_pairs | memory_pairs_pkey | btree | id | sim | sim |  |
| public.memory_sessions | idx_memory_sessions_leaderboard | btree | deck_id, session_date, status | não | sim |  |
| public.memory_sessions | idx_memory_sessions_user | btree | user_id, session_date | não | sim |  |
| public.memory_sessions | memory_sessions_pkey | btree | id | sim | sim |  |
| public.mentorship_mission_progress | idx_mentorship_mission_progress_mission_id | btree | mission_id | não | sim |  |
| public.mentorship_mission_progress | mentorship_mission_progress_pkey | btree | id | sim | sim |  |
| public.mentorship_mission_progress | mentorship_progress_unique | btree | pair_id, mission_id | sim | sim |  |
| public.mentorship_missions | mentorship_missions_pkey | btree | id | sim | sim |  |
| public.mentorship_pairs | mentorship_pairs_pkey | btree | id | sim | sim |  |
| public.mentorship_pairs | mentorship_pairs_unique | btree | mentor_id, apprentice_id | sim | sim |  |
| public.mentorship_requests | mentorship_requests_pkey | btree | id | sim | sim |  |
| public.module_progress | idx_module_progress_module_id | btree | module_id | não | sim |  |
| public.module_progress | module_progress_pkey | btree | id | sim | sim |  |
| public.module_progress | module_progress_user_id_module_id_key | btree | user_id, module_id | sim | sim |  |
| public.mood_entries | mood_entries_pkey | btree | id | sim | sim |  |
| public.mood_entries | mood_entries_user_id_entry_date_key | btree | user_id, entry_date | sim | sim |  |
| public.new_device_alerts | idx_new_device_alerts_device_id | btree | device_id | não | sim |  |
| public.new_device_alerts | idx_new_device_alerts_unread | btree | user_id, is_read | não | sim | `(is_read = false)` |
| public.new_device_alerts | idx_new_device_alerts_user_id | btree | user_id | não | sim |  |
| public.new_device_alerts | new_device_alerts_pkey | btree | id | sim | sim |  |
| public.nine_box_evaluations | idx_nine_box_evaluator | btree | evaluator_id | não | sim |  |
| public.nine_box_evaluations | idx_nine_box_period | btree | evaluation_period | não | sim |  |
| public.nine_box_evaluations | idx_nine_box_user | btree | user_id | não | sim |  |
| public.nine_box_evaluations | nine_box_evaluations_pkey | btree | id | sim | sim |  |
| public.notification_preferences | notification_preferences_pkey | btree | id | sim | sim |  |
| public.notification_preferences | unique_user_notification_prefs | btree | user_id | sim | sim |  |
| public.notification_templates | notification_templates_key_key | btree | key | sim | sim |  |
| public.notification_templates | notification_templates_pkey | btree | id | sim | sim |  |
| public.notifications | idx_notifications_created_at | btree | created_at | não | sim |  |
| public.notifications | idx_notifications_security_digest | btree | created_at | não | sim | `(type = 'security_weekly_digest'::text)` |
| public.notifications | idx_notifications_user_timeline | btree | user_id, created_at | não | sim |  |
| public.notifications | idx_notifications_user_unread | btree | user_id, read | não | sim | `(read = false)` |
| public.notifications | notifications_pkey | btree | id | sim | sim |  |
| public.notifications | notifications_user_type_data_unique | btree | user_id, type | sim | sim |  |
| public.nr1_factor_mappings | idx_nr1_map_category | btree | category_id | não | sim |  |
| public.nr1_factor_mappings | idx_nr1_map_factor | btree | factor_id | não | sim |  |
| public.nr1_factor_mappings | nr1_factor_mappings_pkey | btree | id | sim | sim |  |
| public.nr1_factor_mappings | nr1_factor_mappings_unique | btree | category_id, factor_id | sim | sim |  |
| public.nr1_risk_categories | nr1_risk_categories_key_key | btree | key | sim | sim |  |
| public.nr1_risk_categories | nr1_risk_categories_pkey | btree | id | sim | sim |  |
| public.onboarding_progress | onboarding_progress_pkey | btree | id | sim | sim |  |
| public.onboarding_progress | onboarding_progress_user_id_key | btree | user_id | sim | sim |  |
| public.opinion_responses | idx_opinion_responses_opinion_id | btree | opinion_id | não | sim |  |
| public.opinion_responses | opinion_responses_pkey | btree | id | sim | sim |  |
| public.opinion_supports | idx_opinion_supports_opinion | btree | opinion_id | não | sim |  |
| public.opinion_supports | opinion_supports_pkey | btree | id | sim | sim |  |
| public.opinion_supports | opinion_supports_unique | btree | opinion_id, user_id | sim | sim |  |
| public.opinion_tags | idx_opinion_tags_opinion_id | btree | opinion_id | não | sim |  |
| public.opinion_tags | opinion_tags_pkey | btree | id | sim | sim |  |
| public.opinions | idx_opinions_recipient | btree | recipient_id | não | sim |  |
| public.opinions | idx_opinions_sender | btree | sender_id | não | sim |  |
| public.opinions | idx_opinions_status | btree | status | não | sim |  |
| public.opinions | idx_opinions_status_created | btree | status, created_at | não | sim |  |
| public.opinions | opinions_pkey | btree | id | sim | sim |  |
| public.org_members | idx_org_members_org_id | btree | org_id | não | sim |  |
| public.org_members | idx_org_members_user_id | btree | user_id | não | sim |  |
| public.org_members | org_members_org_id_user_id_key | btree | org_id, user_id | sim | sim |  |
| public.org_members | org_members_pkey | btree | id | sim | sim |  |
| public.org_theme_history | idx_org_theme_history_org | btree | org_id, created_at | não | sim |  |
| public.org_theme_history | idx_org_theme_history_org_id | btree | org_id | não | sim |  |
| public.org_theme_history | org_theme_history_pkey | btree | id | sim | sim |  |
| public.organizations | organizations_custom_domain_key | btree | custom_domain | sim | sim |  |
| public.organizations | organizations_pkey | btree | id | sim | sim |  |
| public.organizations | organizations_slug_key | btree | slug | sim | sim |  |
| public.password_reset_requests | idx_password_reset_requests_reviewed_by | btree | reviewed_by | não | sim |  |
| public.password_reset_requests | idx_password_reset_requests_status | btree | status | não | sim |  |
| public.password_reset_requests | idx_password_reset_requests_user_id | btree | user_id | não | sim |  |
| public.password_reset_requests | password_reset_requests_pkey | btree | id | sim | sim |  |
| public.password_reset_requests | uq_password_reset_pendente_por_usuario | btree | user_id | sim | sim | `(status = 'pending'::text)` |
| public.pdi_checkins | idx_pdi_checkins_plan_id | btree | plan_id | não | sim |  |
| public.pdi_checkins | pdi_checkins_pkey | btree | id | sim | sim |  |
| public.pdi_mentors | idx_pdi_mentors_plan_id | btree | plan_id | não | sim |  |
| public.pdi_mentors | pdi_mentors_pkey | btree | id | sim | sim |  |
| public.pdi_templates | pdi_templates_pkey | btree | id | sim | sim |  |
| public.penalty_rules | penalty_rules_pkey | btree | id | sim | sim |  |
| public.permission_groups | permission_groups_pkey | btree | id | sim | sim |  |
| public.permissions | idx_permissions_module | btree | module | não | sim |  |
| public.permissions | permissions_key_key | btree | key | sim | sim |  |
| public.permissions | permissions_pkey | btree | id | sim | sim |  |
| public.pesos_tarefa | pesos_tarefa_codigo_uk | btree | sistema, codigo | sim | sim | `(codigo IS NOT NULL)` |
| public.pesos_tarefa | pesos_tarefa_pkey | btree | id | sim | sim |  |
| public.pesos_tarefa | pesos_tarefa_sistema_tipo_vigente_de_key | btree | sistema, tipo, vigente_de | sim | sim |  |
| public.position_competencies | idx_position_competencies_competency_id | btree | competency_id | não | sim |  |
| public.position_competencies | idx_position_competencies_position_id | btree | position_id | não | sim |  |
| public.position_competencies | position_competencies_pkey | btree | id | sim | sim |  |
| public.position_task_templates | idx_position_task_templates_position_id | btree | position_id | não | sim |  |
| public.position_task_templates | position_task_templates_pkey | btree | id | sim | sim |  |
| public.positions | idx_positions_department_id | btree | department_id | não | sim |  |
| public.positions | positions_pkey | btree | id | sim | sim |  |
| public.postmortem_actions | idx_pm_actions_postmortem | btree | postmortem_id | não | sim |  |
| public.postmortem_actions | idx_pm_actions_status_due | btree | status, due_date | não | sim | `(status = ANY (ARRAY['open'::text, 'in_progress'::text]))` |
| public.postmortem_actions | idx_postmortem_actions_owner_user_id | btree | owner_user_id | não | sim |  |
| public.postmortem_actions | postmortem_actions_pkey | btree | id | sim | sim |  |
| public.postmortems | idx_postmortems_alert | btree | alert_id | não | sim |  |
| public.postmortems | idx_postmortems_created_by | btree | created_by | não | sim |  |
| public.postmortems | idx_postmortems_status_created | btree | status, created_at | não | sim |  |
| public.postmortems | postmortems_alert_id_key | btree | alert_id | sim | sim |  |
| public.postmortems | postmortems_pkey | btree | id | sim | sim |  |
| public.power_ups | power_ups_pkey | btree | id | sim | sim |  |
| public.power_ups | power_ups_slug_key | btree | slug | sim | sim |  |
| public.prediction_admin_events | idx_prediction_admin_events_market | btree | market_id, created_at | não | sim |  |
| public.prediction_admin_events | prediction_admin_events_pkey | btree | id | sim | sim |  |
| public.prediction_markets | idx_prediction_markets_status | btree | status, locks_at | não | sim |  |
| public.prediction_markets | prediction_markets_pkey | btree | id | sim | sim |  |
| public.prediction_options | idx_prediction_options_market | btree | market_id, sort_order | não | sim |  |
| public.prediction_options | prediction_options_pkey | btree | id | sim | sim |  |
| public.prediction_stakes | idx_prediction_stakes_dedupe | btree | market_id, user_id, dedupe_key | sim | sim | `(dedupe_key IS NOT NULL)` |
| public.prediction_stakes | idx_prediction_stakes_market | btree | market_id, option_id | não | sim |  |
| public.prediction_stakes | idx_prediction_stakes_market_created | btree | market_id, created_at | não | sim |  |
| public.prediction_stakes | idx_prediction_stakes_user | btree | user_id, created_at | não | sim |  |
| public.prediction_stakes | prediction_stakes_dedupe_key_key | btree | dedupe_key | sim | sim |  |
| public.prediction_stakes | prediction_stakes_one_option_per_user | btree | market_id, user_id | sim | sim |  |
| public.prediction_stakes | prediction_stakes_pkey | btree | id | sim | sim |  |
| public.profiles | idx_profiles_confirmed | btree | id | não | sim | `(status = ANY (ARRAY['confirmed'::text, 'invited'::text]))` |
| public.profiles | idx_profiles_display_name_trgm | gin | display_name | não | sim |  |
| public.profiles | idx_profiles_display_name_unaccent | gin |  | não | sim |  |
| public.profiles | idx_profiles_email_trgm | gin | email | não | sim |  |
| public.profiles | idx_profiles_employee_id | btree | employee_id | não | sim | `(employee_id IS NOT NULL)` |
| public.profiles | idx_profiles_level | btree | level, xp | não | sim |  |
| public.profiles | profiles_pkey | btree | id | sim | sim |  |
| public.pulse_responses | idx_pulse_responses_survey_id | btree | survey_id | não | sim |  |
| public.pulse_responses | pulse_responses_pkey | btree | id | sim | sim |  |
| public.pulse_surveys | idx_pulse_surveys_department_id | btree | department_id | não | sim |  |
| public.pulse_surveys | pulse_surveys_pkey | btree | id | sim | sim |  |
| public.purchase_approvals | idx_purchase_approvals_purchase | btree | purchase_id, created_at | não | sim |  |
| public.purchase_approvals | purchase_approvals_pkey | btree | id | sim | sim |  |
| public.push_notification_logs | idx_push_logs_campaign | btree | campaign_id | não | sim |  |
| public.push_notification_logs | idx_push_logs_subscription | btree | subscription_id | não | sim |  |
| public.push_notification_logs | idx_push_logs_user_created | btree | user_id, created_at | não | sim |  |
| public.push_notification_logs | push_notification_logs_pkey | btree | id | sim | sim |  |
| public.push_outbox | idx_push_outbox_pending | btree | created_at | não | sim | `(status = 'pending'::text)` |
| public.push_outbox | idx_push_outbox_status | btree | status, created_at | não | sim | `(status = ANY (ARRAY['pending'::text, 'processing'::text]))` |
| public.push_outbox | idx_push_outbox_user | btree | user_id | não | sim |  |
| public.push_outbox | push_outbox_dedupe_key_unique | btree | dedupe_key | sim | sim |  |
| public.push_outbox | push_outbox_pkey | btree | id | sim | sim |  |
| public.push_outbox_health_snapshots | idx_push_outbox_health_snapshots | btree | created_at | não | sim |  |
| public.push_outbox_health_snapshots | push_outbox_health_snapshots_pkey | btree | id | sim | sim |  |
| public.push_subscriptions | idx_push_subscriptions_user_fingerprint | btree | user_id, device_fingerprint | não | sim | `(device_fingerprint IS NOT NULL)` |
| public.push_subscriptions | push_subscriptions_pkey | btree | id | sim | sim |  |
| public.push_subscriptions | push_subscriptions_user_id_endpoint_key | btree | user_id, endpoint | sim | sim |  |
| public.push_subscriptions | push_subscriptions_user_idx | btree | user_id | não | sim | `(disabled_at IS NULL)` |
| public.push_subscriptions | push_subscriptions_user_last_used_idx | btree | user_id, last_used_at | não | sim |  |
| public.push_sync_events | idx_push_sync_events_user | btree | user_id, created_at | não | sim |  |
| public.push_sync_events | push_sync_events_pkey | btree | id | sim | sim |  |
| public.query_telemetry | idx_query_telemetry_created_at | btree | created_at | não | sim |  |
| public.query_telemetry | idx_query_telemetry_severity | btree | severity | não | sim |  |
| public.query_telemetry | idx_query_telemetry_severity_created | btree | severity, created_at | não | sim |  |
| public.query_telemetry | idx_query_telemetry_table_name | btree | table_name | não | sim |  |
| public.query_telemetry | query_telemetry_pkey | btree | id | sim | sim |  |
| public.quest_assignments | idx_quest_assignments_quest | btree | quest_id | não | sim |  |
| public.quest_assignments | idx_quest_assignments_user_id | btree | user_id | não | sim |  |
| public.quest_assignments | quest_assignments_pkey | btree | id | sim | sim |  |
| public.quest_steps | idx_quest_steps_quest | btree | quest_id | não | sim |  |
| public.quest_steps | quest_steps_pkey | btree | id | sim | sim |  |
| public.quiz_answers | idx_quiz_answers_created | btree | created_at | não | sim |  |
| public.quiz_answers | idx_quiz_answers_question | btree | question_id | não | sim |  |
| public.quiz_answers | idx_quiz_answers_selected_option_id | btree | selected_option_id | não | sim |  |
| public.quiz_answers | idx_quiz_answers_user | btree | user_id | não | sim |  |
| public.quiz_answers | quiz_answers_pkey | btree | id | sim | sim |  |
| public.quiz_options | idx_quiz_options_question | btree | question_id | não | sim |  |
| public.quiz_options | quiz_options_pkey | btree | id | sim | sim |  |
| public.quiz_questions | idx_quiz_questions_department | btree | department_id | não | sim |  |
| public.quiz_questions | idx_quiz_questions_type | btree | quiz_type | não | sim |  |
| public.quiz_questions | quiz_questions_pkey | btree | id | sim | sim |  |
| public.quiz_scores | idx_quiz_scores_played_at | btree | played_at | não | sim |  |
| public.quiz_scores | idx_quiz_scores_user_date | btree | user_id, played_at | não | sim |  |
| public.quiz_scores | quiz_scores_pkey | btree | id | sim | sim |  |
| public.rate_limit_logs | idx_rate_limit_logs_blocked | btree | was_blocked | não | sim | `(was_blocked = true)` |
| public.rate_limit_logs | idx_rate_limit_logs_created | btree | created_at | não | sim |  |
| public.rate_limit_logs | idx_rate_limit_logs_endpoint | btree | endpoint | não | sim |  |
| public.rate_limit_logs | idx_rate_limit_logs_ip | btree | ip_address | não | sim |  |
| public.rate_limit_logs | idx_rate_limit_logs_user_id | btree | user_id | não | sim |  |
| public.rate_limit_logs | rate_limit_logs_pkey | btree | id | sim | sim |  |
| public.rate_limit_rules | rate_limit_rules_pkey | btree | id | sim | sim |  |
| public.registros_excluidos | idx_registros_excluidos_lote | btree | lote | não | sim |  |
| public.registros_excluidos | idx_registros_excluidos_tabela | btree | tabela, id | não | sim |  |
| public.registros_excluidos | registros_excluidos_pkey | btree | id | sim | sim |  |
| public.role_permissions | idx_role_permissions_permission | btree | permission_id | não | sim |  |
| public.role_permissions | idx_role_permissions_role | btree | role_id | não | sim |  |
| public.role_permissions | role_permissions_pkey | btree | id | sim | sim |  |
| public.role_permissions | role_permissions_role_id_permission_id_key | btree | role_id, permission_id | sim | sim |  |
| public.roles | roles_key_key | btree | key | sim | sim |  |
| public.roles | roles_pkey | btree | id | sim | sim |  |
| public.runbook_executions | idx_runbook_exec_alert | btree | alert_id, created_at | não | sim |  |
| public.runbook_executions | idx_runbook_exec_slug | btree | runbook_slug, created_at | não | sim |  |
| public.runbook_executions | idx_runbook_executions_performed_by | btree | performed_by | não | sim |  |
| public.runbook_executions | runbook_executions_pkey | btree | id | sim | sim |  |
| public.sales_campaigns | idx_sales_campaigns_created_by | btree | created_by | não | sim |  |
| public.sales_campaigns | idx_sales_campaigns_department_id | btree | department_id | não | sim |  |
| public.sales_campaigns | idx_sales_campaigns_metric_key | btree | metric_key | não | sim | `(status = 'active'::text)` |
| public.sales_campaigns | idx_sales_campaigns_org_id | btree | org_id | não | sim |  |
| public.sales_campaigns | idx_sales_campaigns_org_status | btree | org_id, status | não | sim |  |
| public.sales_campaigns | idx_sales_campaigns_period | btree | start_date, end_date | não | sim |  |
| public.sales_campaigns | sales_campaigns_pkey | btree | id | sim | sim |  |
| public.saved_filters | idx_saved_filters_default | btree | user_id, entity_type, is_default | não | sim | `(is_default = true)` |
| public.saved_filters | idx_saved_filters_entity_type | btree | entity_type | não | sim |  |
| public.saved_filters | idx_saved_filters_user_entity | btree | user_id, entity_type | não | sim |  |
| public.saved_filters | idx_saved_filters_user_id | btree | user_id | não | sim |  |
| public.saved_filters | saved_filters_pkey | btree | id | sim | sim |  |
| public.saved_filters | unique_filter_name_per_user_entity | btree | user_id, entity_type, name | sim | sim |  |
| public.scratch_card_prizes | scratch_card_prizes_pkey | btree | id | sim | sim |  |
| public.scratch_cards | idx_scratch_cards_user_status | btree | user_id, status | não | sim |  |
| public.scratch_cards | scratch_cards_dedupe_key_unique | btree | dedupe_key | sim | sim |  |
| public.scratch_cards | scratch_cards_pkey | btree | id | sim | sim |  |
| public.scratch_cards | scratch_cards_user_dedupe_uidx | btree | user_id, dedupe_key | sim | sim |  |
| public.scratch_cards | scratch_cards_user_status_idx | btree | user_id, status, created_at | não | sim |  |
| public.seasonal_challenges | idx_seasonal_challenges_event_id | btree | event_id | não | sim |  |
| public.seasonal_challenges | seasonal_challenges_pkey | btree | id | sim | sim |  |
| public.seasonal_events | seasonal_events_pkey | btree | id | sim | sim |  |
| public.security_alerts | idx_security_alerts_ack | btree | acknowledged_at | não | sim | `(acknowledged_at IS NULL)` |
| public.security_alerts | idx_security_alerts_acknowledged_by | btree | acknowledged_by | não | sim |  |
| public.security_alerts | idx_security_alerts_resolved_by | btree | resolved_by | não | sim |  |
| public.security_alerts | idx_security_alerts_severity | btree | severity | não | sim |  |
| public.security_alerts | idx_security_alerts_type | btree | alert_type | não | sim |  |
| public.security_alerts | idx_security_alerts_type_date | btree | alert_type, created_at | não | sim |  |
| public.security_alerts | idx_security_alerts_unresolved | btree | is_resolved | não | sim | `(is_resolved = false)` |
| public.security_alerts | idx_security_alerts_user_id | btree | user_id | não | sim |  |
| public.security_alerts | security_alerts_lucky_wheel_dedupe_idx | btree | alert_type | sim | sim | `(alert_type ~~ 'lucky_wheel_%'::text)` |
| public.security_alerts | security_alerts_pkey | btree | id | sim | sim |  |
| public.security_alerts | security_alerts_prediction_dedupe_idx | btree | alert_type | sim | sim | `(alert_type ~~ 'prediction_%'::text)` |
| public.sequence_attempts | idx_sequence_attempts_leaderboard | btree | procedure_id, attempt_date | não | sim |  |
| public.sequence_attempts | idx_sequence_attempts_proc_user_date | btree | procedure_id, user_id, attempt_date | não | sim |  |
| public.sequence_attempts | idx_sequence_attempts_user | btree | user_id, attempt_date | não | sim |  |
| public.sequence_attempts | idx_sequence_attempts_user_day | btree | user_id, procedure_id, attempt_date | não | sim |  |
| public.sequence_attempts | sequence_attempts_once_per_day | btree | user_id, procedure_id, attempt_date | sim | sim |  |
| public.sequence_attempts | sequence_attempts_pkey | btree | id | sim | sim |  |
| public.sequence_procedures | sequence_procedures_pkey | btree | id | sim | sim |  |
| public.sequence_steps | idx_sequence_steps_procedure | btree | procedure_id, position | não | sim |  |
| public.sequence_steps | sequence_steps_pkey | btree | id | sim | sim |  |
| public.sequence_steps | sequence_steps_procedure_id_position_key | btree | procedure_id, position | sim | sim |  |
| public.session_logs | idx_session_logs_active | btree | is_active | não | sim | `(is_active = true)` |
| public.session_logs | idx_session_logs_user | btree | user_id | não | sim |  |
| public.session_logs | session_logs_pkey | btree | id | sim | sim |  |
| public.shop_promotions | idx_shop_promotions_active | btree | is_active, starts_at, ends_at | não | sim |  |
| public.shop_promotions | idx_shop_promotions_reward | btree | reward_id | não | sim |  |
| public.shop_promotions | shop_promotions_pkey | btree | id | sim | sim |  |
| public.shop_purchases | idx_shop_purchases_reward_id | btree | reward_id | não | sim |  |
| public.shop_purchases | idx_shop_purchases_status_risk | btree | status, risk_score | não | sim |  |
| public.shop_purchases | idx_shop_purchases_user_id | btree | user_id | não | sim |  |
| public.shop_purchases | shop_purchases_pkey | btree | id | sim | sim |  |
| public.shop_purchases | shop_purchases_user_request_id_key | btree | user_id, request_id | sim | sim | `(request_id IS NOT NULL)` |
| public.shop_rewards | shop_rewards_pkey | btree | id | sim | sim |  |
| public.sla_targets | sla_targets_alert_type_key | btree | alert_type | sim | sim |  |
| public.sla_targets | sla_targets_pkey | btree | id | sim | sim |  |
| public.tarefa_evento_estado | tarefa_evento_estado_pkey | btree | tarefa_dono_id | sim | sim |  |
| public.tarefa_penalidade_aplicada | tarefa_penalidade_aplicada_pkey | btree | tarefa_dono_id, dia | sim | sim |  |
| public.tarefa_pontuacao_config | tarefa_pontuacao_config_pkey | btree | id | sim | sim |  |
| public.tarefa_pontuada | tarefa_pontuada_evento_key | btree | evento_id | sim | sim |  |
| public.tarefa_pontuada | tarefa_pontuada_origem_tarefa_key | btree | origem, tarefa_id | sim | sim |  |
| public.tarefa_pontuada | tarefa_pontuada_pkey | btree | id | sim | sim |  |
| public.tarefa_pontuada | tarefa_pontuada_user_idx | btree | user_id, concluida_em | não | sim |  |
| public.task_penalties | idx_task_penalties_task_score_id | btree | task_score_id | não | sim |  |
| public.task_penalties | task_penalties_pkey | btree | id | sim | sim |  |
| public.task_scores | idx_task_scores_status_date | btree | status, assigned_at | não | sim |  |
| public.task_scores | idx_task_scores_task_template_id | btree | task_template_id | não | sim |  |
| public.task_scores | idx_task_scores_user_deadline | btree | user_id, deadline_at | não | sim | `(deadline_at IS NOT NULL)` |
| public.task_scores | idx_task_scores_user_status | btree | user_id, status | não | sim |  |
| public.task_scores | task_scores_pkey | btree | id | sim | sim |  |
| public.team_members | idx_team_members_department_id | btree | department_id | não | sim |  |
| public.team_members | team_members_pkey | btree | id | sim | sim |  |
| public.team_members | team_members_user_id_department_id_key | btree | user_id, department_id | sim | sim |  |
| public.tournament_matches | idx_tournament_matches | btree | tournament_id, round | não | sim |  |
| public.tournament_matches | idx_tournament_matches_tid | btree | tournament_id, round, slot | não | sim |  |
| public.tournament_matches | tournament_matches_pkey | btree | id | sim | sim |  |
| public.tournament_matches | tournament_matches_unique | btree | tournament_id, round, slot | sim | sim |  |
| public.tournament_participants | idx_tournament_participants | btree | tournament_id, seed | não | sim |  |
| public.tournament_participants | idx_tournament_participants_user | btree | user_id | não | sim |  |
| public.tournament_participants | tournament_participants_pkey | btree | id | sim | sim |  |
| public.tournament_participants | tournament_participants_tournament_id_seed_key | btree | tournament_id, seed | sim | sim |  |
| public.tournament_participants | tournament_participants_unique | btree | tournament_id, user_id | sim | sim |  |
| public.tournaments | idx_tournaments_status | btree | status, registration_opens_at | não | sim |  |
| public.tournaments | tournaments_pkey | btree | id | sim | sim |  |
| public.trail_enrollments | idx_trail_enrollments_trail_id | btree | trail_id | não | sim |  |
| public.trail_enrollments | trail_enrollments_pkey | btree | id | sim | sim |  |
| public.trail_enrollments | trail_enrollments_user_id_trail_id_key | btree | user_id, trail_id | sim | sim |  |
| public.trail_modules | idx_trail_modules_trail_id | btree | trail_id | não | sim |  |
| public.trail_modules | trail_modules_pkey | btree | id | sim | sim |  |
| public.trail_prerequisites | idx_trail_prerequisites_prerequisite_id | btree | prerequisite_trail_id | não | sim |  |
| public.trail_prerequisites | idx_trail_prerequisites_trail_id | btree | trail_id | não | sim |  |
| public.trail_prerequisites | trail_prerequisites_pkey | btree | id | sim | sim |  |
| public.trail_prerequisites | trail_prerequisites_trail_id_prerequisite_trail_id_key | btree | trail_id, prerequisite_trail_id | sim | sim |  |
| public.two_factor_sessions | two_factor_sessions_expira_idx | btree | expires_at | não | sim |  |
| public.two_factor_sessions | two_factor_sessions_pkey | btree | id | sim | sim |  |
| public.two_factor_sessions | two_factor_sessions_user_id_session_id_key | btree | user_id, session_id | sim | sim |  |
| public.user_achievements | idx_user_achievements_achievement_id | btree | achievement_id | não | sim |  |
| public.user_achievements | user_achievements_pkey | btree | id | sim | sim |  |
| public.user_achievements | user_achievements_user_id_achievement_id_key | btree | user_id, achievement_id | sim | sim |  |
| public.user_avatar_config | idx_user_avatar_config_selected_accessory | btree | selected_accessory | não | sim |  |
| public.user_avatar_config | idx_user_avatar_config_selected_background | btree | selected_background | não | sim |  |
| public.user_avatar_config | idx_user_avatar_config_selected_badge_style | btree | selected_badge_style | não | sim |  |
| public.user_avatar_config | idx_user_avatar_config_selected_effect | btree | selected_effect | não | sim |  |
| public.user_avatar_config | idx_user_avatar_config_selected_frame | btree | selected_frame | não | sim |  |
| public.user_avatar_config | user_avatar_config_pkey | btree | id | sim | sim |  |
| public.user_avatar_config | user_avatar_config_user_id_key | btree | user_id | sim | sim |  |
| public.user_avatar_items | idx_user_avatar_items_item_id | btree | item_id | não | sim |  |
| public.user_avatar_items | user_avatar_items_pkey | btree | id | sim | sim |  |
| public.user_avatar_items | user_avatar_items_user_id_item_id_key | btree | user_id, item_id | sim | sim |  |
| public.user_cards | idx_user_cards_user | btree | user_id, card_id | não | sim |  |
| public.user_cards | user_cards_pkey | btree | id | sim | sim |  |
| public.user_cards | user_cards_unique | btree | user_id, card_id | sim | sim |  |
| public.user_certifications | idx_user_certifications_certification_id | btree | certification_id | não | sim |  |
| public.user_certifications | user_certifications_certificate_code_key | btree | certificate_code | sim | sim |  |
| public.user_certifications | user_certifications_pkey | btree | id | sim | sim |  |
| public.user_certifications | user_certifications_user_id_certification_id_key | btree | user_id, certification_id | sim | sim |  |
| public.user_challenges | idx_user_challenges_user_active | btree | user_id, is_active | não | sim |  |
| public.user_challenges | user_challenges_pkey | btree | id | sim | sim |  |
| public.user_combos | user_combos_pkey | btree | id | sim | sim |  |
| public.user_combos | user_combos_user_id_combo_date_key | btree | user_id, combo_date | sim | sim |  |
| public.user_competency_assessments | idx_user_competency_assessments_competency_id | btree | competency_id | não | sim |  |
| public.user_competency_assessments | idx_user_competency_assessments_feedback_cycle_id | btree | feedback_cycle_id | não | sim |  |
| public.user_competency_assessments | user_competency_assessments_pkey | btree | id | sim | sim |  |
| public.user_demographic_values | idx_user_demographic_values_attribute_id | btree | attribute_id | não | sim |  |
| public.user_demographic_values | unique_user_demographic_value | btree | user_id, attribute_id | sim | sim |  |
| public.user_demographic_values | user_demographic_values_pkey | btree | id | sim | sim |  |
| public.user_devices | idx_user_devices_fingerprint | btree | device_fingerprint | não | sim |  |
| public.user_devices | idx_user_devices_user_id | btree | user_id | não | sim |  |
| public.user_devices | user_devices_pkey | btree | id | sim | sim |  |
| public.user_devices | user_devices_user_id_device_fingerprint_key | btree | user_id, device_fingerprint | sim | sim |  |
| public.user_leagues | idx_user_leagues_league_id | btree | league_id | não | sim |  |
| public.user_leagues | user_leagues_pkey | btree | id | sim | sim |  |
| public.user_leagues | user_leagues_user_id_key | btree | user_id | sim | sim |  |
| public.user_mission_progress | idx_user_mission_progress_mission_id | btree | mission_id | não | sim |  |
| public.user_mission_progress | user_mission_progress_pkey | btree | id | sim | sim |  |
| public.user_mission_progress | user_mission_progress_user_id_mission_id_period_start_key | btree | user_id, mission_id, period_start | sim | sim |  |
| public.user_permission_groups | idx_user_permission_groups_permission_group_id | btree | permission_group_id | não | sim |  |
| public.user_permission_groups | unique_user_permission_group | btree | user_id, permission_group_id | sim | sim |  |
| public.user_permission_groups | user_permission_groups_pkey | btree | id | sim | sim |  |
| public.user_positions | idx_user_positions_position_id | btree | position_id | não | sim |  |
| public.user_positions | user_positions_pkey | btree | id | sim | sim |  |
| public.user_positions | user_positions_user_id_position_id_key | btree | user_id, position_id | sim | sim |  |
| public.user_power_ups | user_power_ups_pkey | btree | id | sim | sim |  |
| public.user_power_ups | user_power_ups_user_expira_idx | btree | user_id, expires_at | não | sim |  |
| public.user_roles | user_roles_pkey | btree | id | sim | sim |  |
| public.user_roles | user_roles_user_id_role_key | btree | user_id, role | sim | sim |  |
| public.user_seasonal_progress | idx_user_seasonal_progress_challenge_id | btree | challenge_id | não | sim |  |
| public.user_seasonal_progress | user_seasonal_progress_pkey | btree | id | sim | sim |  |
| public.user_seasonal_progress | user_seasonal_progress_user_id_challenge_id_key | btree | user_id, challenge_id | sim | sim |  |
| public.user_titles | idx_user_titles_title_id | btree | title_id | não | sim |  |
| public.user_titles | idx_user_titles_user | btree | user_id | não | sim |  |
| public.user_titles | user_titles_pkey | btree | id | sim | sim |  |
| public.user_titles | user_titles_user_title_uidx | btree | user_id, title_id | sim | sim |  |
| public.user_two_factor | user_two_factor_pkey | btree | id | sim | sim |  |
| public.user_two_factor | user_two_factor_user_id_key | btree | user_id | sim | sim |  |
| public.ux_events | idx_ux_events_occurred_at | btree | occurred_at | não | sim |  |
| public.ux_events | idx_ux_events_rota | btree | route_pattern, occurred_at | não | sim |  |
| public.ux_events | ux_events_pkey | btree | id | sim | sim |  |
| public.ux_feedback | ux_feedback_autor_idx | btree | user_id | não | sim |  |
| public.ux_feedback | ux_feedback_pkey | btree | id | sim | sim |  |
| public.ux_feedback | ux_feedback_rota_idx | btree | route_pattern, created_at | não | sim |  |
| public.ux_flow_events | idx_ux_flow_events_flow_quando | btree | flow, occurred_at | não | sim |  |
| public.ux_flow_events | idx_ux_flow_events_sessao | btree | session_id | não | sim |  |
| public.ux_flow_events | ux_flow_events_pkey | btree | id | sim | sim |  |
| public.wager_budget_settings | wager_budget_settings_pkey | btree | id | sim | sim |  |
| public.wager_entries | idx_wager_entries_question | btree | question_id | não | sim |  |
| public.wager_entries | idx_wager_entries_user_created | btree | user_id, created_at | não | sim |  |
| public.wager_entries | idx_wager_entries_user_date | btree | user_id, created_at | não | sim |  |
| public.wager_entries | wager_entries_pkey | btree | id | sim | sim |  |
| public.wager_entries | wager_entries_question_id_user_id_key | btree | question_id, user_id | sim | sim |  |
| public.wager_integrity_review_events | idx_wager_integrity_review_events | btree | review_id, created_at | não | sim |  |
| public.wager_integrity_review_events | idx_wager_review_events_lookup | btree | window_days, target_user_id, anomaly_code, created_at | não | sim |  |
| public.wager_integrity_review_events | wager_integrity_review_events_pkey | btree | id | sim | sim |  |
| public.wager_integrity_reviews | idx_wager_integrity_reviews_lookup | btree | window_days, status, updated_at | não | sim |  |
| public.wager_integrity_reviews | idx_wager_integrity_reviews_user | btree | target_user_id, status | não | sim |  |
| public.wager_integrity_reviews | wager_integrity_reviews_pkey | btree | id | sim | sim |  |
| public.wager_integrity_reviews | wager_integrity_reviews_unique | btree | target_user_id, anomaly_code, window_days | sim | sim |  |
| public.wager_questions | idx_wager_questions_date | btree | scheduled_date | não | sim |  |
| public.wager_questions | uq_wager_questions_date_active | btree | scheduled_date | sim | sim | `is_active` |
| public.wager_questions | wager_questions_pkey | btree | id | sim | sim |  |
| public.webauthn_challenges | idx_webauthn_challenges_challenge | btree | challenge | não | sim |  |
| public.webauthn_challenges | idx_webauthn_challenges_user_id | btree | user_id | não | sim |  |
| public.webauthn_challenges | webauthn_challenges_pkey | btree | id | sim | sim |  |
| public.webauthn_credentials | idx_webauthn_credentials_user_id | btree | user_id | não | sim |  |
| public.webauthn_credentials | webauthn_credentials_credential_id_key | btree | credential_id | sim | sim |  |
| public.webauthn_credentials | webauthn_credentials_pkey | btree | id | sim | sim |  |
| public.webhook_delivery_logs | idx_webhook_delivery_logs_subscription_created | btree | subscription_id, created_at | não | sim |  |
| public.webhook_delivery_logs | webhook_delivery_logs_pkey | btree | id | sim | sim |  |
| public.webhook_idempotency | webhook_idempotency_expires_at_idx | btree | expires_at | não | sim |  |
| public.webhook_idempotency | webhook_idempotency_idempotency_key_key | btree | idempotency_key | sim | sim |  |
| public.webhook_idempotency | webhook_idempotency_pkey | btree | id | sim | sim |  |
| public.webhook_idempotency | webhook_idempotency_provider_created_idx | btree | provider, created_at | não | sim |  |
| public.webhook_subscriptions | idx_webhook_subs_active | btree | is_active | não | sim | `(is_active = true)` |
| public.webhook_subscriptions | idx_webhook_subscriptions_api_key_id | btree | api_key_id | não | sim |  |
| public.webhook_subscriptions | webhook_subscriptions_pkey | btree | id | sim | sim |  |
| public.weekly_challenges | weekly_challenges_pkey | btree | id | sim | sim |  |
| public.zapp_grupos_trabalho | zapp_grupos_trabalho_group_key_unico | btree | group_key | sim | sim |  |
| public.zapp_grupos_trabalho | zapp_grupos_trabalho_nome_unico | btree | nome | sim | sim |  |
| public.zapp_grupos_trabalho | zapp_grupos_trabalho_pkey | btree | id | sim | sim |  |
| public.zapp_mensagens | idx_zapp_mensagens_grupo | btree | grupo_id | não | sim | `(grupo_id IS NOT NULL)` |
| public.zapp_mensagens | zapp_mensagens_created_at_idx | btree | created_at | não | sim |  |
| public.zapp_mensagens | zapp_mensagens_notificacao_unica | btree | notificacao_id | sim | sim | `(notificacao_id IS NOT NULL)` |
| public.zapp_mensagens | zapp_mensagens_pendentes_idx | btree | status | não | sim | `(status <> 'enviado'::text)` |
| public.zapp_mensagens | zapp_mensagens_pkey | btree | id | sim | sim |  |
