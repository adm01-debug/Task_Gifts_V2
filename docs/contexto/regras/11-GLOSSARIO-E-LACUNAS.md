# 11 · GLOSSÁRIO, DADOS DE REFERÊNCIA E LACUNAS

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `affe504e33` · branch `main` · 2027-01-02 18:13 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## Glossário do domínio (entidades do sistema)

| Termo | Significado / valores | Tamanho | Origem |
|---|---|---|---|
| `_internal.dispatch_config` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `_internal.migration_log` | Quais migrations foram aplicadas fora do fluxo automatico, com data e origem. | 5 colunas | migration |
| `achievements` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `action_plan_items` | _(sem COMMENT ON TABLE — significado não documentado)_ | 22 colunas | migration |
| `action_plan_updates` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `action_plans` | _(sem COMMENT ON TABLE — significado não documentado)_ | 26 colunas | migration |
| `activity_comments` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `activity_reactions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `ai_coach_messages` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `ai_course_jobs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `announcement_reactions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `announcement_reads` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `announcements` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `api_request_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `atraso_pendente_do_gestor` | _(sem COMMENT ON TABLE — significado não documentado)_ | 22 colunas | types.ts |
| `attendance_records` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `attendance_settings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `attendance_streaks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `auction_admin_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `auction_bids` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `auctions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `audit_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `avatar_items` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `bingo_board_tasks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `bingo_boards` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `bingo_cards` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `bingo_marks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `blocked_ips` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `board_moves` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `board_player_states` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `board_tiles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `board_trails` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `boss_battle_damage` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `boss_battle_rewards` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `boss_battles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 20 colunas | migration |
| `boss_win_rate_goals` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `campaign_participants` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `campaign_progress_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `campaign_result_imports` | _(sem COMMENT ON TABLE — significado não documentado)_ | 18 colunas | migration |
| `campaign_result_rows` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `campaign_team_members` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `campaign_team_split_batches` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `campaign_team_split_entries` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `campaign_teams` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `card_definitions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `card_packs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `card_set_claims` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `card_trades` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `celebrations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `certifications` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `challenge_templates` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `checkin_templates` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `checkins` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `climate_benchmarks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `climate_pillar_scores` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `climate_question_answers` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `climate_survey_questions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `climate_survey_responses` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `climate_surveys` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `colaborador_grupo_suprimento` | Colaborador que nao quer receber o aviso no grupo do departamento (Zapp). | 4 colunas | migration |
| `colaborador_vinculo` | De-para entre o colaborador do Departamento Pessoal (ids.dp_colaborador_id) e o perfil daqui. Sem ele o evento de tarefa chega sem dono da pontuacao. | 5 colunas | migration |
| `colaboradores_sem_conta` | Colaborador do Departamento Pessoal sem conta no Task Gifts. O aviso individual vai ao telefone; sem telefone ou com opt_out, ao grupo do departamento. | 12 colunas | migration |
| `competencies` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `cron_job_watch_baseline` | Primeira vez que o vigia dos jobs viu cada job. Job sem linha aqui nunca foi observado, entao nao e' tratado como parado. | 2 colunas | migration |
| `custom_badges` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `custom_quests` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `custom_ranks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `custom_titles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `demographic_attributes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `demographic_values_panel` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `department_missions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `department_rankings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `department_war_contributions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `department_war_departments` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `department_war_metrics` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `department_war_results` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `department_wars` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `departments` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `development_plan_actions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `development_plans` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `direct_duels` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `economy_grants` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `engagement_action_playbooks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `engagement_answers` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `engagement_cycles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `engagement_factors` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `engagement_question_assignments` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `engagement_question_pool` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `engagement_snapshots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `enps_responses` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `enps_surveys` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `entity_versions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `evento_inbox` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `executive_monthly_reports` | _(sem COMMENT ON TABLE — significado não documentado)_ | 22 colunas | migration |
| `external_api_keys` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `external_tasks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 22 colunas | migration |
| `extrato_pontos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | types.ts |
| `feedback_cycles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `feedback_evaluations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `feedback_questions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `feedback_requests` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `feedback_responses` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `feedback_results` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `gamification_themes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `geo_access_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `geo_allowed_countries` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `geo_blocking_rules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `geo_settings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `goal_templates` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `goal_updates` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `goals` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `indicadores_360_chaves` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | types.ts |
| `ip_access_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `ip_whitelist` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `key_results` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `kudos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `kudos_badges` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `league_history` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `leagues` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `learning_trails` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `level_configs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `liberacoes_de_banco` | Trilha permanente de liberacoes de banco (quem liberou, qual PR, qual commit, com que evidencia). Substitui a descricao efemera do status de commit. | 10 colunas | migration |
| `lightning_quiz_answers` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `lightning_quiz_questions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `lightning_quiz_sessions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `login_attempts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `lucky_drop_claims` | Aberturas do lucky drop. O valor e a raridade sao decididos por open_lucky_drop, nunca pelo cliente. | 7 colunas | migration |
| `lucky_wheel_payout_snapshots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `lucky_wheel_prize_audit` | Trilha imutavel de calibracao da Roleta da Sorte. Escrita apenas por trigger SECURITY DEFINER. | 7 colunas | migration |
| `lucky_wheel_prizes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `lucky_wheel_settings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `lucky_wheel_settings_audit` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `lucky_wheel_spins` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `lucky_wheel_whatif_snapshots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `memory_decks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `memory_pairs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `memory_sessions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `mentorship_mission_progress` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `mentorship_missions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `mentorship_pairs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `mentorship_requests` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `module_progress` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `mood_entries` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `new_device_alerts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `nine_box_evaluations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `notification_preferences` | _(sem COMMENT ON TABLE — significado não documentado)_ | 22 colunas | migration |
| `notification_templates` | Modelos de notificacao (assunto/corpo com {{variaveis}}). Editaveis pelo admin; lidos por notificationTemplatesService.render. | 13 colunas | migration |
| `notifications` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `nr1_factor_mappings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `nr1_risk_categories` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `onboarding_progress` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `opinion_responses` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `opinion_supports` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `opinion_tags` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `opinions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `org_members` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `org_theme_history` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `organizations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `password_reset_requests` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `pdi_checkins` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `pdi_mentors` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `pdi_templates` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `penalty_rules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `permission_groups` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `permissions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `pesos_tarefa` | E456: peso de 1 a 5 por tipo de tarefa (ESPEC-PESO §2.1 e §3). Vigencia por data: mudanca de regra nunca recalcula o passado. | 17 colunas | migration |
| `position_competencies` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `position_task_templates` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `positions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `postmortem_actions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `postmortems` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `power_ups` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `prediction_admin_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `prediction_markets` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `prediction_options` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `prediction_stakes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `profiles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 22 colunas | migration |
| `profiles_public` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `pulse_responses` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `pulse_surveys` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `purchase_approvals` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `push_notification_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `push_outbox` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `push_outbox_health_snapshots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `push_subscriptions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `push_sync_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `query_telemetry` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `quest_assignments` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `quest_steps` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `quiz_answers` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `quiz_options` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `quiz_questions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `quiz_scores` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `rate_limit_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `rate_limit_rules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `registros_excluidos` | Trilha imutável de exclusões. Sem acesso direto pela API: leitura por listar_registros_excluidos, volta por restaurar_registro_excluido. Sem FK de propósito: a trilha sobrevive ao que foi excluído. | 11 colunas | migration |
| `role_permissions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `roles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `runbook_executions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `sales_campaigns` | _(sem COMMENT ON TABLE — significado não documentado)_ | 22 colunas | migration |
| `saved_filters` | Filtros salvos por usuários para diferentes entidades | 8 colunas | migration |
| `scratch_card_prizes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `scratch_cards` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `seasonal_challenges` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `seasonal_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `security_alerts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 18 colunas | migration |
| `sequence_attempts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `sequence_procedures` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `sequence_steps` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `session_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `shop_promotions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `shop_purchases` | Compras da loja. Só a função purchase_shop_reward (SECURITY DEFINER) escreve; o cliente não insere/edita/apaga. | 19 colunas | migration |
| `shop_rewards` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `sla_targets` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `tarefa_evento_estado` | Maior versao_dono aplicada por tarefa do dono: evento de versao menor/igual nao repete efeito economico. | 5 colunas | migration |
| `tarefa_penalidade_aplicada` | Uma linha por tarefa e dia util: garante que a penalidade de atraso nao seja cobrada duas vezes no mesmo dia (reentrega ou evento repetido). | 7 colunas | migration |
| `tarefa_pontuacao_config` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `task_penalties` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `task_scores` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `team_members` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `tournament_matches` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `tournament_participants` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `tournaments` | _(sem COMMENT ON TABLE — significado não documentado)_ | 22 colunas | migration |
| `trail_enrollments` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `trail_modules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `trail_prerequisites` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `two_factor_sessions` | Sessões de auth que já apresentaram o segundo fator. Escrita só por RPC SECURITY DEFINER; sem policy, logo nenhum cliente lê ou grava direto. | 5 colunas | migration |
| `user_achievements` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `user_avatar_config` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `user_avatar_items` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `user_cards` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `user_certifications` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `user_challenges` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `user_combos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `user_competency_assessments` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `user_demographic_values` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `user_devices` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `user_leagues` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `user_mission_progress` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `user_permission_groups` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `user_positions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `user_power_ups` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `user_roles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `user_seasonal_progress` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `user_titles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `user_two_factor` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `ux_events` | Evento de navegacao do front (page_view por rota). Escrita em lote pelo hook useRouteTelemetry; leitura na aba Navegacao de /admin/telemetria. | 10 colunas | migration |
| `ux_feedback` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `ux_flow_events` | Funil de fluxos (etapa 199). Nenhuma PII: so flow/phase/step/sessao/viewport. Abandono e calculado no relatorio (timeout 30 min), nunca no cliente. | 9 colunas | migration |
| `wager_budget_settings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `wager_entries` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `wager_integrity_review_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `wager_integrity_reviews` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `wager_questions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `webauthn_challenges` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `webauthn_credentials` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `webhook_delivery_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `webhook_delivery_stats_24h` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | types.ts |
| `webhook_idempotency` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `webhook_subscriptions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `weekly_challenges` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `zapp_grupos_trabalho` | Grupos de WhatsApp de trabalho da Promo Brindes (JID ...@g.us) enderecados pelo Zapp Web V2. | 9 colunas | migration |
| `zapp_mensagens` | Pedido e resposta de cada mensagem enviada ao colaborador pelo Zapp Web V2 (log/outbox). | 17 colunas | migration |
| `app_role` (enum) | admin, manager, employee |  | banco |
| `quest_difficulty` (enum) | easy, medium, hard, expert |  | banco |
| `quest_status` (enum) | draft, active, archived |  | banco |
| `audit_action` (enum) | user_signup, user_login, profile_update, xp_gained, level_up, coins_earned, coins_spent, quest_created, quest_updated, quest_deleted, quest_assigned, quest_completed, kudos_given, kudos_received, achievement_unlocked, streak_updated, department_created, department_updated, team_member_added, team_member_removed, role_assigned, role_removed, api_key_created, api_key_rotated, api_key_status_changed, api_key_deleted |  | banco |
| `module_content_type` (enum) | video, text, quiz, flashcard, infographic, simulation, checklist |  | banco |
| `trail_status` (enum) | draft, published, archived |  | banco |
| `mission_frequency` (enum) | daily, weekly, monthly |  | banco |
| `reward_category` (enum) | product, benefit, experience |  | banco |
| `reward_rarity` (enum) | common, rare, epic, legendary |  | banco |
| `purchase_status` (enum) | pending, approved, delivered, cancelled |  | banco |
| `task_completion_status` (enum) | pending, on_time, late, rejected, rework |  | banco |
| `climate_pillar` (enum) | recognition, autonomy, growth, leadership, peers, purpose, environment, communication, benefits, balance |  | banco |
| `opinion_category` (enum) | suggestion, complaint, compliment, question, other |  | banco |
| `opinion_urgency` (enum) | low, normal, high, critical |  | banco |
| `opinion_status` (enum) | new, read, in_progress, resolved, archived |  | banco |
| `engagement_answer_format` (enum) | slider, stars, emoji, cards, checkbox, percentage, text |  | banco |
| `engagement_cycle_status` (enum) | scheduled, active, closed |  | banco |
| `evaluator_type` (enum) | self, manager, peer, direct_report, external |  | banco |
| `feedback_cycle_status` (enum) | draft, active, collecting, processing, completed, cancelled |  | banco |
| `ConfirmVariant` (TS) | danger \| warning \| default |  | `src/components/ConfirmDialog.tsx` |
| `MessageType` (TS) | error \| success \| info \| warning |  | `src/components/GlobalMessageProvider.tsx` |
| `RankTier` (TS) | master \| champion \| top3 \| top10 \| top50 \| rising |  | `src/components/RankingBadge.tsx` |
| `EstadoAtualizacao` (TS) | idle \| sucesso \| falha |  | `src/components/mobile/useAtualizacao.ts` |
| `FiltroDeNotificacoes` (TS) | todas \| nao-lidas |  | `src/components/notifications/ListaDeNotificacoes.tsx` |
| `BaldeDeNotificacoes` (TS) | hoje \| ontem \| semana \| antigas |  | `src/components/notifications/agruparNotificacoes.ts` |
| `CategoryFilter` (TS) | all \| trails \| quests \| users |  | `src/components/search/SearchFilters.tsx` |
| `DifficultyFilter` (TS) | all \| easy \| medium \| hard \| expert |  | `src/components/search/SearchFilters.tsx` |
| `PapelMinimo` (TS) | admin \| manager |  | `src/components/search/destinosDaBusca.ts` |
| `EscopoDaBusca` (TS) | tudo \| acoes \| pessoas \| trilhas \| loja |  | `src/components/search/destinosDaBusca.ts` |
| `ActivityType` (TS) | all \| xp_gained \| level_up \| quest_completed \| kudos_given \| kudos_received \| achievement_unlocked \| streak_updated |  | `src/components/social/FeedFilters.tsx` |
| `PeriodType` (TS) | today \| week \| month \| all \| custom |  | `src/components/social/FeedFilters.tsx` |
| `ErrorStateVariant` (TS) | error \| not-found \| forbidden \| offline \| crash |  | `src/components/ui/error-state.tsx` |
| `ToastTone` (TS) | success \| error \| warning \| info |  | `src/components/ui/sonner.tsx` |
| `TomDoIndicador` (TS) | neutral \| primary \| success \| warning \| danger |  | `src/components/ui/stat-card.tsx` |
| `HapticStyle` (TS) | light \| medium \| heavy \| success \| warning \| error \| selection \| none |  | `src/hooks/useHaptics.ts` |
| `MetodoDeVoltar` (TS) | button \| swipe \| browser |  | `src/hooks/useNavigationHelpers.ts` |
| `AppRole` (TS) | admin \| manager \| employee |  | `src/hooks/useRBAC.ts` |
| … +166 linhas — lista completa em `context.json` | | | |

## Dados de referência (seed — planos, categorias, perfis fixos)

_nenhum item encontrado_

## Auditoria de consistência (código × schema) — trate como NÃO VERIFICADO

> `status`: inclui estados só de UI/realtime (ex.: `uploading`, `SUBSCRIBED`) que nunca vão ao banco — confira o arquivo antes de concluir que falta valor no enum.

| Tipo | Problema | Onde |
|---|---|---|
| status | valor `weekend` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/AttendanceCalendar.tsx`<br>`escreve:src/components/AttendanceCalendar.tsx` |
| status | valor `future` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/AttendanceCalendar.tsx`<br>`escreve:src/components/AttendanceCalendar.tsx` |
| status | valor `today-pending` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/AttendanceCalendar.tsx`<br>`escreve:src/components/AttendanceCalendar.tsx` |
| status | valor `absent` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/AttendanceCalendar.tsx`<br>`escreve:src/components/AttendanceCalendar.tsx` |
| status | valor `punctual` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/AttendanceCalendar.tsx` |
| status | valor `fulfilled` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useAdminUsers.utils.ts` |
| status | valor `creditado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useCelebrations.ts`<br>`escreve:src/services/celebrationsService.ts` |
| status | valor `ja_creditado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useCelebrations.ts` |
| status | valor `sem_premio` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useCelebrations.ts` |
| status | valor `SUBSCRIBED` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useNotifications.ts`<br>`compara:src/lib/realtimeStatus.ts` |
| status | valor `CHANNEL_ERROR` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/realtimeStatus.ts` |
| status | valor `TIMED_OUT` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/realtimeStatus.ts` |
| status | valor `CLOSED` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/realtimeStatus.ts` |
| status | valor `expiring_soon` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/services/certificationsService.ts` |
| status | valor `online` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/stories/data-display/StatsAndTables.stories.tsx` |
| status | valor `away` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/stories/data-display/StatsAndTables.stories.tsx` |
| status | valor `Online` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/stories/user/AvatarAndProfile.stories.tsx` |
| status | valor `Ausente` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/stories/user/AvatarAndProfile.stories.tsx` |
| status | valor `Ocupado` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/stories/user/AvatarAndProfile.stories.tsx` |
| status | valor `Offline` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/stories/user/AvatarAndProfile.stories.tsx` |
| status | valor `queued` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/_shared/contracts/_fixtures/responses.ts` |
| status | valor `network_error` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/webhook-dispatcher/index.ts` |
| status | valor `ja_tentado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/zapp-mensagens/index.ts` |
| status | valor `unblock` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/zapp-mensagens-canal/evolution-go-routes.ts` |
| status | valor `sending` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/zapp-mensagens-canal/index.ts`<br>`escreve:supabase/functions/zapp-mensagens-canal/index.ts` |
| status | valor `Contabilizando` para `etapa` usado no código não existe em nenhum enum do banco/TS | `escreve:src/components/campaigns/CampaignImportDialog.tsx` |
| status | valor `parsing` para `stage` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/campaigns/CampaignImportDialog.tsx` |
| status | valor `saving` para `stage` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/campaigns/CampaignImportDialog.tsx` |
| status | valor `preview` para `stage` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/campaigns/CampaignImportDialog.tsx` |
| status | valor `claimable` para `state` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/cards/SetRewardsPanel.tsx` |
| status | valor `claimed` para `state` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/cards/SetRewardsPanel.tsx` |
| status | valor `fresh` para `state` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/_shared/webhookSecurity.ts` |
| status | valor `unavailable` para `state` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/_shared/webhookSecurity.ts` |
| status | valor `fechado` para `estado` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/navigation/ScreenFeedback.tsx` |
| status | valor `agradecendo` para `estado` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/navigation/ScreenFeedback.tsx` |
| status | valor `perguntando` para `estado` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/navigation/ScreenFeedback.tsx` |
| status | valor `intro` para `fase` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/ui/lucky-drop.tsx` |
| status | valor `opening` para `fase` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/ui/lucky-drop.tsx` |
| status | valor `reveal` para `fase` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/ui/lucky-drop.tsx` |
| status | valor `limite` para `fase` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/ui/lucky-drop.tsx` |
| status | valor `erro` para `fase` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/ui/lucky-drop.tsx` |
| status | valor `playing` para `phase` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/LightningQuizPage.tsx` |
| status | valor `result` para `phase` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/LightningQuizPage.tsx` |
| coluna | coluna `is_active` usada no código não existe no schema de `profiles` |  |
| coluna | coluna `user_id` usada no código não existe no schema de `profiles` |  |
| tabela | tabela `a` usada no código não existe nas migrations/types do repo | `scripts/ai-context/cenarios.mjs` |
| tabela | tabela `contacts` usada no código não existe nas migrations/types do repo | `scripts/ai-context/gerar.unit.mjs`<br>`supabase/functions/zapp-mensagens-canal/evolution-helpers.ts`<br>`supabase/functions/zapp-mensagens-canal/index.ts` |
| tabela | tabela `dashboard_table` usada no código não existe nas migrations/types do repo | `scripts/ai-context/gerar.unit.mjs` |
| tabela | tabela `emails` usada no código não existe nas migrations/types do repo | `scripts/ai-context/gerar.unit.mjs` |
| tabela | tabela `external_channel_routing` usada no código não existe nas migrations/types do repo | `supabase/functions/zapp-mensagens-canal/index.ts` |
| tabela | tabela `external_collaborators` usada no código não existe nas migrations/types do repo | `supabase/functions/zapp-mensagens-canal/index.ts` |
| tabela | tabela `external_groups` usada no código não existe nas migrations/types do repo | `supabase/functions/zapp-mensagens-canal/index.ts` |
| tabela | tabela `external_message_log` usada no código não existe nas migrations/types do repo | `supabase/functions/zapp-mensagens-canal/index.ts` |
| tabela | tabela `external_project_keys` usada no código não existe nas migrations/types do repo | `supabase/functions/zapp-mensagens-canal/index.ts` |
| tabela | tabela `external_projects` usada no código não existe nas migrations/types do repo | `supabase/functions/zapp-mensagens-canal/index.ts` |
| tabela | tabela `fantasma` usada no código não existe nas migrations/types do repo | `scripts/ai-context/cenarios.mjs` |
| tabela | tabela `fixture_table` usada no código não existe nas migrations/types do repo | `scripts/ai-context/gerar.unit.mjs` |
| tabela | tabela `ghost_table` usada no código não existe nas migrations/types do repo | `scripts/ai-context/gerar.unit.mjs` |
| tabela | tabela `message_reactions` usada no código não existe nas migrations/types do repo | `supabase/functions/zapp-mensagens-canal/evolution-helpers.ts` |
| tabela | tabela `messages` usada no código não existe nas migrations/types do repo | `supabase/functions/zapp-mensagens-canal/evolution-helpers.ts`<br>`supabase/functions/zapp-mensagens-canal/index.ts` |
| tabela | tabela `payments` usada no código não existe nas migrations/types do repo | `scripts/ai-context/gerar.unit.mjs` |
| tabela | tabela `runtime_table` usada no código não existe nas migrations/types do repo | `scripts/ai-context/gerar.unit.mjs` |
| tabela | tabela `so_teste` usada no código não existe nas migrations/types do repo | `scripts/ai-context/cenarios.mjs` |
| tabela | tabela `t` usada no código não existe nas migrations/types do repo | `scripts/ai-context/cenarios.mjs` |
| tabela | tabela `t1` usada no código não existe nas migrations/types do repo | `scripts/ai-context/cenarios.mjs` |
| tabela | tabela `tools_runtime` usada no código não existe nas migrations/types do repo | `scripts/ai-context/gerar.unit.mjs` |
| tabela | tabela `tx` usada no código não existe nas migrations/types do repo | `scripts/ai-context/cenarios.mjs` |
| tabela | tabela `whatsapp_connections` usada no código não existe nas migrations/types do repo | `supabase/functions/zapp-mensagens-canal/evolution-helpers.ts`<br>`supabase/functions/zapp-mensagens-canal/index.ts` |
| tabela | tabela `whatsapp_groups` usada no código não existe nas migrations/types do repo | `supabase/functions/zapp-mensagens-canal/index.ts` |
| rls | `attendance_records`: front faz INSERT mas nenhuma política RLS permite INSERT → vai falhar/retornar vazio para usuários | `src/services/attendanceService.ts` |
| rls | `attendance_records`: front faz UPDATE mas nenhuma política RLS permite UPDATE → vai falhar/retornar vazio para usuários | `src/services/attendanceService.ts` |
| rls | `attendance_streaks`: front faz INSERT mas nenhuma política RLS permite INSERT → vai falhar/retornar vazio para usuários | `src/services/attendanceService.ts` |
| rls | `attendance_streaks`: front faz UPDATE mas nenhuma política RLS permite UPDATE → vai falhar/retornar vazio para usuários | `src/services/attendanceService.ts` |
| rls | `demographic_values_panel`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/services/demographicsService.ts` |
| rls | `development_plans`: front faz DELETE mas nenhuma política RLS permite DELETE → vai falhar/retornar vazio para usuários | `src/services/developmentPlanService.ts` |
| rls | `lucky_wheel_prizes`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/services/luckyWheelService.ts` |
| rls | `lucky_wheel_spins`: acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/services/luckyWheelService.ts` |
| rls | `profiles_public`: acessada do front (5 arquivo(s)) sem RLS (não encontrado) | `src/services/campaignTeamsService.ts`<br>`src/services/luckyWheelService.ts`<br>`src/services/profilesService.ts`<br>`src/services/salesCampaignsService.ts` |
| rls | `roles`: front faz INSERT mas nenhuma política RLS permite INSERT → vai falhar/retornar vazio para usuários | `src/services/rbacService.ts` |
| rls | `roles`: front faz UPDATE mas nenhuma política RLS permite UPDATE → vai falhar/retornar vazio para usuários | `src/services/rbacService.ts` |
| rls | `roles`: front faz DELETE mas nenhuma política RLS permite DELETE → vai falhar/retornar vazio para usuários | `src/services/rbacService.ts` |
| rls | `user_devices`: front faz DELETE mas nenhuma política RLS permite DELETE → vai falhar/retornar vazio para usuários | `src/hooks/useDeviceDetection.ts` |
| rls | `user_mission_progress`: front faz UPDATE mas nenhuma política RLS permite UPDATE → vai falhar/retornar vazio para usuários | `src/services/missionsService.ts` |
| edge | edge function `dashboard-edge` invocada mas não existe em supabase/functions/ | `scripts/ai-context/gerar.unit.mjs` |
| edge | edge function `fixture-edge` invocada mas não existe em supabase/functions/ | `scripts/ai-context/gerar.unit.mjs` |
| edge | edge function `ghost-edge` invocada mas não existe em supabase/functions/ | `scripts/ai-context/gerar.unit.mjs` |
| edge | edge function `inexistente` invocada mas não existe em supabase/functions/ | `scripts/ai-context/cenarios.mjs` |
| edge | edge function `orphan-fn` invocada mas não existe em supabase/functions/ | `scripts/ai-context/gerar.unit.mjs` |
| edge | edge function `other` invocada mas não existe em supabase/functions/ | `scripts/ai-context/cenarios.mjs` |
| edge | edge function `runtime-fn` invocada mas não existe em supabase/functions/ | `scripts/ai-context/gerar.unit.mjs` |
| edge | edge function `runtime-missing` invocada mas não existe em supabase/functions/ | `scripts/ai-context/gerar.unit.mjs` |
| edge | edge function `send-email` invocada mas não existe em supabase/functions/ | `scripts/ai-context/gerar.unit.mjs` |
| edge | edge function `tools-edge` invocada mas não existe em supabase/functions/ | `scripts/ai-context/gerar.unit.mjs` |
| rpc | RPC `consume_rate_limit` chamada mas não definida nas migrations/types | `supabase/functions/zapp-mensagens-canal/validation.ts` |
| rpc | RPC `dashboard_rpc` chamada mas não definida nas migrations/types | `scripts/ai-context/gerar.unit.mjs` |
| rpc | RPC `demo` chamada mas não definida nas migrations/types | `scripts/supabase_snapshot/test_snapshot.py` |
| rpc | RPC `fixture_rpc` chamada mas não definida nas migrations/types | `scripts/ai-context/gerar.unit.mjs` |
| rpc | RPC `fn` chamada mas não definida nas migrations/types | `scripts/supabase_snapshot/snapshot.py` |
| rpc | RPC `get_instance_token` chamada mas não definida nas migrations/types | `supabase/functions/zapp-mensagens-canal/evolution-instance-token.ts` |
| rpc | RPC `ghost_rpc` chamada mas não definida nas migrations/types | `scripts/ai-context/gerar.unit.mjs` |
| rpc | RPC `is_admin` chamada mas não definida nas migrations/types | `scripts/ai-context/gerar.unit.mjs` |
| rpc | RPC `nome` chamada mas não definida nas migrations/types | `scripts/supabase_snapshot/snapshot.py` |
| rpc | RPC `r1` chamada mas não definida nas migrations/types | `scripts/ai-context/cenarios.mjs` |
| rpc | RPC `resolve_network_policy` chamada mas não definida nas migrations/types | `supabase/functions/zapp-mensagens-canal/request-policy.ts` |
| rpc | RPC `runtime_rpc` chamada mas não definida nas migrations/types | `scripts/ai-context/gerar.unit.mjs` |
| rpc | RPC `tools_rpc` chamada mas não definida nas migrations/types | `scripts/ai-context/gerar.unit.mjs` |
| dinâmico | 2 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `scripts/regras_negocio/generate.py` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/zapp-mensagens-canal/evolution-types.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/zapp-mensagens-canal/rate-limit-log.ts` |
| segurança | função `increment_announcement_views` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20260513182957_06fe3260-2448-4d8d-af2c-95782b57ef58.sql` |
| segurança | função `cleanup_expired_idempotency_keys` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20260520163657_25dfdf55-387e-4b6a-87a8-b1fb2491ce04.sql` |

## Lacunas — o que este contexto NÃO consegue responder (perguntas para o dono do negócio)

- Nenhuma regra manual em `manual/`: prazos, limites, exceções comerciais, quem aprova o quê — só o negócio sabe.
- `profiles.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `quest_assignments.current_step` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `shop_purchases.approval_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `onboarding_progress.current_step` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `user_certifications.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `api_request_logs.response_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `webhook_subscriptions.last_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `webhook_delivery_logs.response_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `external_tasks.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `climate_surveys.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `feedback_evaluations.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `pdi_mentors.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `webhook_idempotency.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `runbook_executions.step_index` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `runbook_executions.step_title` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `campaign_team_split_batches.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `wager_integrity_review_events.previous_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `wager_integrity_review_events.new_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `ux_flow_events.step` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `profiles_public.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- 243/263 tabelas sem `COMMENT ON TABLE` — o significado de negócio não está no schema: `entity_versions`, `profiles`, `user_roles`, `departments`, `team_members`, `custom_quests`, `quest_steps`, `quest_assignments`, `notifications`, `kudos_badges`, `kudos`, `audit_logs` …
- Há tabelas usadas no código sem migration no repo — o schema real pode ter sido alterado pelo painel.

## Regras manuais presentes

_nenhuma — copie `manual/TEMPLATE-regras-de-negocio.md`_
