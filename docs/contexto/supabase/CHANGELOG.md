# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2027-01-02 18:34 UTC

- **functions** alterado (2): `public.indicadores_360_gifts(p_chave text)`, `public.indicadores_360_registrar_uso(p_chave text)`
- **migrations** adicionado (1): `20261309000000_porta_360_gifts_aceita_pelo_coletor`

## 2027-01-02 11:10 UTC

- **colunas** adicionado (13): `public.tarefa_pontuada.coins`, `public.tarefa_pontuada.concluida_em`, `public.tarefa_pontuada.criada_em`, `public.tarefa_pontuada.evento_id`, `public.tarefa_pontuada.external_task_id`, `public.tarefa_pontuada.id`, `public.tarefa_pontuada.motivo`, `public.tarefa_pontuada.origem`, `public.tarefa_pontuada.resultado`, `public.tarefa_pontuada.tarefa_dono_id`, `public.tarefa_pontuada.tarefa_id`, `public.tarefa_pontuada.user_id`, `public.tarefa_pontuada.xp`
- **constraints** adicionado (7): `public.tarefa_pontuada.tarefa_pontuada_coins_check`, `public.tarefa_pontuada.tarefa_pontuada_evento_key`, `public.tarefa_pontuada.tarefa_pontuada_origem_tarefa_key`, `public.tarefa_pontuada.tarefa_pontuada_pkey`, `public.tarefa_pontuada.tarefa_pontuada_resultado_check`, `public.tarefa_pontuada.tarefa_pontuada_user_id_fkey`, `public.tarefa_pontuada.tarefa_pontuada_xp_check`
- **edge functions** alterado (2): `ai-coach`, `tarefa-eventos`
- **functions** adicionado (2): `public.minhas_tarefas_pontuadas(p_limite integer)`, `public.tarefas_pontuadas_do_time(p_limite integer)`
- **functions** alterado (2): `public.aplicar_evento_tarefa(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.has_role(_user_id uuid, _role app_role)`
- **grants** adicionado (2): `public.tarefa_pontuada:authenticated`, `public.tarefa_pontuada:service_role`
- **indexes** adicionado (4): `public.tarefa_pontuada_evento_key`, `public.tarefa_pontuada_origem_tarefa_key`, `public.tarefa_pontuada_pkey`, `public.tarefa_pontuada_user_idx`
- **lints** adicionado (2): `policy_auth_fn_not_wrapped:public.tarefa_pontuada.tarefa_pontuada_dono_le`, `policy_auth_fn_not_wrapped:public.tarefa_pontuada.tarefa_pontuada_gestor_le`
- **migrations** adicionado (1): `20261307000000_e289_tarefa_pontuada`
- **policies (RLS)** adicionado (2): `public.tarefa_pontuada.tarefa_pontuada_dono_le`, `public.tarefa_pontuada.tarefa_pontuada_gestor_le`
- **tabelas** adicionado (1): `public.tarefa_pontuada`

## 2027-01-02 10:22 UTC

- **functions** alterado (6): `public.aplicar_evento_tarefa(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.complete_task_score(p_task_score_id uuid, p_status task_completion_status)`, `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.has_role(_user_id uuid, _role app_role)`, `public.minhas_tarefas_externas()`

## 2027-01-02 00:28 UTC

- **colunas** adicionado (10): `public.liberacoes_de_banco.ambiente`, `public.liberacoes_de_banco.autor`, `public.liberacoes_de_banco.autor_id`, `public.liberacoes_de_banco.commit_sha`, `public.liberacoes_de_banco.criado_em`, `public.liberacoes_de_banco.evidencia`, `public.liberacoes_de_banco.id`, `public.liberacoes_de_banco.migrations_aplicadas`, `public.liberacoes_de_banco.motivo`, `public.liberacoes_de_banco.pr_numero`
- **constraints** adicionado (3): `public.liberacoes_de_banco.liberacoes_de_banco_ambiente_check`, `public.liberacoes_de_banco.liberacoes_de_banco_autor_id_fkey`, `public.liberacoes_de_banco.liberacoes_de_banco_pkey`
- **functions** adicionado (1): `public.registrar_liberacao_de_banco(p_pr_numero integer, p_commit_sha text, p_motivo text, p_evidencia text)`
- **functions** alterado (2): `public.estornar_ganho_da_tarefa(p_user_id uuid, p_tipo text, p_motivo text)`, `public.has_role(_user_id uuid, _role app_role)`
- **grants** adicionado (2): `public.liberacoes_de_banco:authenticated`, `public.liberacoes_de_banco:service_role`
- **indexes** adicionado (4): `public.extrato_pontos_um_estorno_por_origem`, `public.liberacoes_de_banco_criado_em_idx`, `public.liberacoes_de_banco_pkey`, `public.liberacoes_de_banco_pr_commit_key`
- **lints** adicionado (3): `fk_without_index:public.liberacoes_de_banco.liberacoes_de_banco_autor_id_fkey`, `policy_auth_fn_not_wrapped:public.liberacoes_de_banco.liberacoes_de_banco_admin_le`, `policy_auth_fn_not_wrapped:public.liberacoes_de_banco.liberacoes_de_banco_admin_registra`
- **lints** removido (1): `fk_without_index:public.extrato_pontos.extrato_pontos_estorna_id_fkey`
- **migrations** adicionado (2): `20261302100000_registro_liberacoes_de_banco`, `20261306010000_estorno_tranca_origem_e_um_por_ganho`
- **policies (RLS)** adicionado (2): `public.liberacoes_de_banco.liberacoes_de_banco_admin_le`, `public.liberacoes_de_banco.liberacoes_de_banco_admin_registra`
- **tabelas** adicionado (1): `public.liberacoes_de_banco`

## 2027-01-01 16:47 UTC

- **functions** alterado (2): `public.estornar_ganho_da_tarefa(p_user_id uuid, p_tipo text, p_motivo text)`, `public.has_role(_user_id uuid, _role app_role)`

## 2026-12-31 22:25 UTC

- **functions** alterado (1): `public.has_role(_user_id uuid, _role app_role)`

## 2026-12-31 21:42 UTC

- **functions** alterado (3): `public.send_climate_survey_reminders()`, `public.send_pulse_survey_reminders()`, `public.user_wants_in_app_notification(_user_id uuid, _type text)`

## 2026-12-31 21:34 UTC

- **cron jobs** adicionado (1): `86:pulse-survey-reminders`
- **functions** adicionado (6): `public.data_local(p_quando timestamp with time zone)`, `public.enps_respostas(p_survey_id uuid)`, `public.mantem_anonimato_ja_prometido()`, `public.pulse_mantem_anonimato()`, `public.pulse_respostas_sem_autor(p_survey_id uuid)`, `public.send_pulse_survey_reminders()`
- **functions** alterado (7): `public._require_admin()`, `public._require_manager_or_admin()`, `public.get_monthly_trends()`, `public.get_quiz_category_stats()`, `public.has_role(_user_id uuid, _role app_role)`, `public.send_climate_survey_reminders()`, `public.user_wants_in_app_notification(_user_id uuid, _type text)`
- **lints** adicionado (2): `policy_auth_fn_not_wrapped:public.enps_responses.Admin le respostas de eNPS identificado`, `policy_auth_fn_not_wrapped:public.pulse_responses.Gestao le respostas de pesquisa identificada`
- **lints** removido (4): `policy_auth_fn_not_wrapped:public.engagement_answers.engagement_answers_admin_all`, `policy_auth_fn_not_wrapped:public.engagement_answers.engagement_answers_manager_select`, `policy_auth_fn_not_wrapped:public.enps_responses.Admins can view all responses`, `policy_auth_fn_not_wrapped:public.pulse_responses.Managers can view anonymous aggregated responses`
- **migrations** adicionado (5): `20261304092000_lembrete_da_pesquisa_rapida`, `20261304093000_pesquisa_rapida_anonima_de_verdade`, `20261304094000_aviso_de_clima_abre_a_pesquisa`, `20261304095000_anonimato_em_opinioes_engajamento_e_enps`, `20261305150000_e041_xp_do_mes_e_dia_de_brasilia`
- **policies (RLS)** adicionado (2): `public.enps_responses.Admin le respostas de eNPS identificado`, `public.pulse_responses.Gestao le respostas de pesquisa identificada`
- **policies (RLS)** removido (4): `public.engagement_answers.engagement_answers_admin_all`, `public.engagement_answers.engagement_answers_manager_select`, `public.enps_responses.Admins can view all responses`, `public.pulse_responses.Managers can view anonymous aggregated responses`
- **policies (RLS)** alterado (4): `public.opinion_responses.Responders can create responses`, `public.opinion_responses.View opinion responses`, `public.opinion_tags.Manage opinion tags`, `public.opinions.View opinions`
- **triggers** adicionado (3): `public.enps_surveys.trg_mantem_anonimato`, `public.opinions.trg_mantem_anonimato`, `public.pulse_surveys.trg_pulse_mantem_anonimato`

## 2026-12-31 21:07 UTC

- **functions** alterado (11): `public._require_admin()`, `public._require_manager_or_admin()`, `public.can_handle_opinion(_opinion_id uuid, _user_id uuid)`, `public.get_department_metrics()`, `public.get_monthly_trends()`, `public.get_opinion_feed(p_scope text, p_status text, p_limit integer)`, `public.get_quiz_category_stats()`, `public.has_role(_user_id uuid, _role app_role)`, `public.notifications_enfileira_push()`, `public.send_climate_survey_reminders()`, `public.user_wants_in_app_notification(_user_id uuid, _type text)`

## 2026-12-31 20:48 UTC

- **functions** alterado (1): `public.push_quiet_hours_until(_user_id uuid)`

## 2026-12-31 19:28 UTC

- **edge functions** alterado (7): `admin-alerts`, `ai-coach`, `competency-alerts`, `detect-new-device`, `indicadores-360`, `verify-ip`, `webhook-ping`

## 2026-12-31 18:14 UTC

- **functions** alterado (1): `public.has_role(_user_id uuid, _role app_role)`

## 2026-12-31 16:05 UTC

- **edge functions** alterado (8): `admin-alerts`, `ai-coach`, `competency-alerts`, `detect-new-device`, `generate-quiz-questions`, `indicadores-360`, `verify-ip`, `webhook-ping`

## 2026-12-31 14:38 UTC

- **config: auth_config** alterado (1): `auth_config`

## 2026-12-31 14:22 UTC

- **functions** alterado (1): `public.aplicar_trilha_exclusao()`

## 2026-12-31 13:17 UTC

- **functions** alterado (9): `public.atraso_do_dia_util(p_horas_uteis numeric, p_resposta_rapida boolean, p_prazo_horas_uteis numeric)`, `public.extrato_pontos_imutavel()`, `public.faixa_do_peso(p_soma integer)`, `public.fator_da_natureza(p_grau text)`, `public.fator_do_dano(p_dano smallint)`, `public.has_role(_user_id uuid, _role app_role)`, `public.peso_do_caso(p_linha pesos_tarefa)`, `public.pesos_tarefa_antes_de_gravar()`, `public.simular_atraso_da_tarefa(p_sistema text, p_tipo text, p_horas_uteis numeric, p_dano smallint, p_grau text, p_circunstancia numeric, p_ganho_no_mes integer)`

## 2026-12-31 12:45 UTC

- **functions** alterado (1): `public.listar_pesos_tarefa(p_sistema text)`

## 2026-12-31 12:33 UTC

- **constraints** alterado (1): `public.pesos_tarefa.pesos_tarefa_dano_tipico_check`
- **migrations** adicionado (1): `20261304091100_pesos_corrigidos_bonus_e_estorno`

## 2026-12-31 11:20 UTC

- **functions** alterado (12): `public.aplicar_trilha_exclusao()`, `public.atraso_do_dia_util(p_horas_uteis numeric, p_resposta_rapida boolean, p_prazo_horas_uteis numeric)`, `public.bonus_da_entrega(p_peso integer, p_usou_ate_metade_do_prazo boolean, p_aceita_antecipacao boolean, p_sequencia integer, p_tarefa_critica_salva boolean, p_cobriu_colega boolean)`, `public.estornar_ganho_da_tarefa(p_user_id uuid, p_tipo text, p_motivo text)`, `public.extrato_pontos_imutavel()`, `public.faixa_do_peso(p_soma integer)`, `public.fator_da_natureza(p_grau text)`, `public.fator_do_dano(p_dano smallint)`, `public.has_role(_user_id uuid, _role app_role)`, `public.peso_do_caso(p_linha pesos_tarefa)`, `public.pesos_tarefa_antes_de_gravar()`, `public.simular_atraso_da_tarefa(p_sistema text, p_tipo text, p_horas_uteis numeric, p_dano smallint, p_grau text, p_circunstancia numeric, p_ganho_no_mes integer)`

## 2026-12-31 01:04 UTC

- **functions** adicionado (4): `public._grant_titles_internal(p_user uuid)`, `public.profiles_concede_titulos_por_nivel()`, `public.shop_purchases_concede_titulos()`, `public.user_achievements_concede_titulos()`
- **indexes** adicionado (1): `public.user_titles_user_title_uidx`
- **migrations** adicionado (1): `20261301000500_catalogo_de_selos_e_entrega_de_titulos`
- **triggers** adicionado (3): `public.profiles.trg_profiles_concede_titulos`, `public.shop_purchases.trg_shop_purchases_concede_titulos`, `public.user_achievements.trg_user_achievements_concede_titulos`

## 2026-12-31 00:29 UTC

- **functions** alterado (1): `public.has_role(_user_id uuid, _role app_role)`

## 2026-12-30 21:47 UTC

- **colunas** adicionado (4): `public.pesos_tarefa.cargo`, `public.pesos_tarefa.causa_externa`, `public.pesos_tarefa.codigo`, `public.pesos_tarefa.dano_tipico`
- **constraints** adicionado (2): `public.pesos_tarefa.pesos_tarefa_causa_externa_check`, `public.pesos_tarefa.pesos_tarefa_dano_tipico_check`
- **functions** adicionado (2): `public.bonus_da_entrega(p_peso integer, p_usou_ate_metade_do_prazo boolean, p_aceita_antecipacao boolean, p_sequencia integer, p_tarefa_critica_salva boolean, p_cobriu_colega boolean)`, `public.estornar_ganho_da_tarefa(p_user_id uuid, p_tipo text, p_motivo text)`
- **functions** removido (1): `public.bonus_da_entrega(p_peso integer, p_usou_ate_metade_do_prazo boolean, p_aceita_antecipacao boolean, p_sequencia integer, p_tarefa_critica_salva boolean)`
- **functions** alterado (5): `public.faixa_do_peso(p_soma integer)`, `public.has_role(_user_id uuid, _role app_role)`, `public.listar_pesos_tarefa(p_sistema text)`, `public.peso_do_caso(p_linha pesos_tarefa)`, `public.simular_atraso_da_tarefa(p_sistema text, p_tipo text, p_horas_uteis numeric, p_dano smallint, p_grau text, p_circunstancia numeric, p_ganho_no_mes integer)`
- **indexes** adicionado (1): `public.pesos_tarefa_codigo_uk`
- **migrations** adicionado (1): `20261304090000_peso_inicial_bonus_e_estorno`

## 2026-12-30 21:11 UTC

- **colunas** adicionado (2): `public.indicadores_360_chaves.revogada_em`, `public.indicadores_360_chaves.ultimo_acesso_em`
- **colunas** alterado (1): `public.indicadores_360_chaves.chave_hash`
- **functions** adicionado (4): `public.indicadores_360_definir_chave_ativa(p_id uuid, p_ativo boolean)`, `public.indicadores_360_listar_chaves()`, `public.indicadores_360_registrar_uso(p_chave text)`, `public.indicadores_360_revogar_chave(p_id uuid)`
- **functions** alterado (7): `public.aplicar_trilha_exclusao()`, `public.get_department_metrics()`, `public.get_executive_metrics()`, `public.get_monthly_trends()`, `public.has_role(_user_id uuid, _role app_role)`, `public.indicadores_360_cadastrar_chave(p_nome text, p_chave text, p_empresa_id text, p_expira_em timestamp with time zone)`, `public.indicadores_360_gifts(p_chave text)`
- **migrations** adicionado (3): `20261230124500_e513_horas_de_treino_reais`, `20261230132000_e513_relatorio_sem_formula`, `20261230140000_gestao_chaves_indicadores_360`
- **triggers** alterado (1): `public.indicadores_360_chaves.zz_exclusao_logica`

## 2026-12-30 19:30 UTC

- **edge functions** adicionado (1): `indicadores-360`
- **edge functions** alterado (14): `ai-coach`, `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-device-revoked`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `send-campaign-push`, `tarefa-eventos`, `webhook-health-monitor`, `zapp-mensagens`, `zapp-mensagens-canal`
- **functions** alterado (4): `public._require_admin()`, `public.get_department_metrics()`, `public.get_executive_metrics()`, `public.get_monthly_trends()`

## 2026-12-30 19:28 UTC

- **functions** alterado (6): `public.arquivar_registro_excluido()`, `public.barrar_exclusao_em_massa()`, `public.barrar_truncate()`, `public.has_role(_user_id uuid, _role app_role)`, `public.indicadores_360_cadastrar_chave(p_nome text, p_chave text, p_empresa_id text, p_expira_em timestamp with time zone)`, `public.indicadores_360_gifts(p_chave text)`

## 2026-12-30 10:16 UTC

- **functions** adicionado (1): `public.descartar_registro_tecnico(p_tabela text, p_antes_de interval, p_limite integer)`
- **functions** alterado (3): `public.aplicar_trilha_exclusao()`, `public.arquivar_registro_excluido()`, `public.barrar_exclusao_em_massa()`
- **migrations** adicionado (1): `20261303090000_trilha_nas_tabelas_tecnicas`
- **triggers** adicionado (6): `public.query_telemetry.zz_exclusao_logica`, `public.query_telemetry.zz_exclusao_logica_inicio`, `public.query_telemetry.zz_exclusao_logica_uma_por_vez`, `public.webauthn_challenges.zz_exclusao_logica`, `public.webauthn_challenges.zz_exclusao_logica_inicio`, `public.webauthn_challenges.zz_exclusao_logica_uma_por_vez`

## 2026-12-30 09:46 UTC

- **functions** alterado (3): `public.arquivar_registro_excluido()`, `public.barrar_exclusao_em_massa()`, `public.barrar_truncate()`

## 2026-12-30 03:35 UTC

- **functions** alterado (5): `public.atrasos_a_classificar(p_limite integer)`, `public.cadastrar_peso_tarefa(p_sistema text, p_tipo text, p_rotulo text, p_nota_data smallint, p_nota_dinheiro smallint, p_nota_cliente smallint, p_nota_cascata smallint, p_nota_irreversivel smallint, p_conta_na_mae boolean, p_ajuste_resposta_rapida boolean, p_aceita_bonus_antecipacao boolean, p_pontua_por text, p_prazo_minutos integer)`, `public.classificar_atraso_da_tarefa(p_atraso_id uuid, p_grau text, p_motivo text)`, `public.listar_pesos_tarefa(p_sistema text)`, `public.simular_atraso_da_tarefa(p_sistema text, p_tipo text, p_horas_uteis numeric, p_dano smallint, p_grau text, p_circunstancia numeric, p_ganho_no_mes integer)`

## 2026-12-30 01:42 UTC

- **colunas** adicionado (59): `public.atraso_pendente_do_gestor.atraso_horas_uteis`, `public.atraso_pendente_do_gestor.circunstancia`, `public.atraso_pendente_do_gestor.classificar_ate`, `public.atraso_pendente_do_gestor.criado_em`, `public.atraso_pendente_do_gestor.dano`, `public.atraso_pendente_do_gestor.decidido_em`, `public.atraso_pendente_do_gestor.decidido_por`, `public.atraso_pendente_do_gestor.dias_uteis_atraso`, `public.atraso_pendente_do_gestor.fator_tempo`, `public.atraso_pendente_do_gestor.grau_decidido`, `public.atraso_pendente_do_gestor.grau_proposto`, `public.atraso_pendente_do_gestor.id`, `public.atraso_pendente_do_gestor.motivo`, `public.atraso_pendente_do_gestor.natureza`, `public.atraso_pendente_do_gestor.origem_atraso`, `public.atraso_pendente_do_gestor.peso`, `public.atraso_pendente_do_gestor.peso_tarefa_id`, `public.atraso_pendente_do_gestor.sistema`, `public.atraso_pendente_do_gestor.tarefa_dono_id`, `public.atraso_pendente_do_gestor.tipo`, `public.atraso_pendente_do_gestor.titulo`, `public.atraso_pendente_do_gestor.user_id`, `public.atraso_pendente_do_gestor.valor_pontos`, `public.extrato_pontos.atraso_id`, `public.extrato_pontos.conta_aberta`, `public.extrato_pontos.criado_em`, `public.extrato_pontos.estorna_id`, `public.extrato_pontos.explicacao`, `public.extrato_pontos.id`, `public.extrato_pontos.pontos`, `public.extrato_pontos.pontos_brutos`, `public.extrato_pontos.pontos_cortados_pelo_teto`, `public.extrato_pontos.tipo`, `public.extrato_pontos.user_id`, `public.extrato_pontos.vale_de_verdade`, `public.indicadores_360_chaves.ativo`, `public.indicadores_360_chaves.chave_hash`, `public.indicadores_360_chaves.criado_em`, `public.indicadores_360_chaves.empresa_id`, `public.indicadores_360_chaves.expira_em` … (+19)
- **constraints** adicionado (30): `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_atraso_horas_uteis_check`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_circunstancia_check`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_dano_check`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_dias_uteis_atraso_check`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_fator_tempo_check`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_grau_decidido_check`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_grau_proposto_check`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_natureza_check`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_origem_atraso_check`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_peso_check`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_peso_tarefa_id_fkey`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_pkey`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_user_id_fkey`, `public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_valor_pontos_check`, `public.extrato_pontos.extrato_pontos_atraso_id_fkey`, `public.extrato_pontos.extrato_pontos_estorna_id_fkey`, `public.extrato_pontos.extrato_pontos_pkey`, `public.extrato_pontos.extrato_pontos_pontos_cortados_pelo_teto_check`, `public.extrato_pontos.extrato_pontos_user_id_fkey`, `public.indicadores_360_chaves.indicadores_360_chaves_chave_hash_key`, `public.indicadores_360_chaves.indicadores_360_chaves_pkey`, `public.pesos_tarefa.pesos_tarefa_nota_cascata_check`, `public.pesos_tarefa.pesos_tarefa_nota_cliente_check`, `public.pesos_tarefa.pesos_tarefa_nota_data_check`, `public.pesos_tarefa.pesos_tarefa_nota_dinheiro_check`, `public.pesos_tarefa.pesos_tarefa_nota_irreversivel_check`, `public.pesos_tarefa.pesos_tarefa_pkey`, `public.pesos_tarefa.pesos_tarefa_pontua_por_check`, `public.pesos_tarefa.pesos_tarefa_prazo_minutos_check`, `public.pesos_tarefa.pesos_tarefa_sistema_tipo_vigente_de_key`
- **functions** adicionado (17): `public.abrir_atraso_do_gestor(p_sistema text, p_tipo text, p_tarefa_dono_id uuid, p_user_id uuid, p_titulo text, p_horas_uteis numeric, p_dano smallint, p_origem text)`, `public.atraso_do_dia_util(p_horas_uteis numeric, p_resposta_rapida boolean, p_prazo_horas_uteis numeric)`, `public.atrasos_a_classificar(p_limite integer)`, `public.bonus_da_entrega(p_peso integer, p_usou_ate_metade_do_prazo boolean, p_aceita_antecipacao boolean, p_sequencia integer, p_tarefa_critica_salva boolean)`, `public.cadastrar_peso_tarefa(p_sistema text, p_tipo text, p_rotulo text, p_nota_data smallint, p_nota_dinheiro smallint, p_nota_cliente smallint, p_nota_cascata smallint, p_nota_irreversivel smallint, p_conta_na_mae boolean, p_ajuste_resposta_rapida boolean, p_aceita_bonus_antecipacao boolean, p_pontua_por text, p_prazo_minutos integer)`, `public.classificar_atraso_da_tarefa(p_atraso_id uuid, p_grau text, p_motivo text)`, `public.extrato_pontos_imutavel()`, `public.faixa_do_peso(p_soma integer)`, `public.fator_da_natureza(p_grau text)`, `public.fator_do_dano(p_dano smallint)`, `public.indicadores_360_cadastrar_chave(p_nome text, p_chave text, p_empresa_id text, p_expira_em timestamp with time zone)`, `public.indicadores_360_gifts(p_chave text)`, `public.listar_pesos_tarefa(p_sistema text)`, `public.meu_extrato_de_pontos(p_dias integer)`, `public.peso_do_caso(p_linha pesos_tarefa)`, `public.pesos_tarefa_antes_de_gravar()`, `public.simular_atraso_da_tarefa(p_sistema text, p_tipo text, p_horas_uteis numeric, p_dano smallint, p_grau text, p_circunstancia numeric, p_ganho_no_mes integer)`
- **functions** alterado (4): `public.arquivar_registro_excluido()`, `public.barrar_exclusao_em_massa()`, `public.barrar_truncate()`, `public.has_role(_user_id uuid, _role app_role)`
- **grants** adicionado (7): `public.atraso_pendente_do_gestor:authenticated`, `public.atraso_pendente_do_gestor:service_role`, `public.extrato_pontos:authenticated`, `public.extrato_pontos:service_role`, `public.indicadores_360_chaves:service_role`, `public.pesos_tarefa:authenticated`, `public.pesos_tarefa:service_role`
- **indexes** adicionado (8): `public.atraso_pendente_do_gestor_idx`, `public.atraso_pendente_do_gestor_pkey`, `public.extrato_pontos_pkey`, `public.extrato_pontos_user_idx`, `public.indicadores_360_chaves_chave_hash_key`, `public.indicadores_360_chaves_pkey`, `public.pesos_tarefa_pkey`, `public.pesos_tarefa_sistema_tipo_vigente_de_key`
- **lints** adicionado (8): `fk_without_index:public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_peso_tarefa_id_fkey`, `fk_without_index:public.atraso_pendente_do_gestor.atraso_pendente_do_gestor_user_id_fkey`, `fk_without_index:public.extrato_pontos.extrato_pontos_atraso_id_fkey`, `fk_without_index:public.extrato_pontos.extrato_pontos_estorna_id_fkey`, `policy_auth_fn_not_wrapped:public.atraso_pendente_do_gestor.atraso_pendente_dono_le`, `policy_auth_fn_not_wrapped:public.extrato_pontos.extrato_pontos_do_dono`, `rls_no_policies:public.indicadores_360_chaves`, `rpc_anon_executable:public.indicadores_360_gifts(p_chave text)`
- **migrations** adicionado (2): `20261302110000_porta_indicadores_360_gifts`, `20261302120000_peso_de_tarefa_e_natureza_do_atraso`
- **policies (RLS)** adicionado (3): `public.atraso_pendente_do_gestor.atraso_pendente_dono_le`, `public.extrato_pontos.extrato_pontos_do_dono`, `public.pesos_tarefa.pesos_tarefa_leitura`
- **tabelas** adicionado (4): `public.atraso_pendente_do_gestor`, `public.extrato_pontos`, `public.indicadores_360_chaves`, `public.pesos_tarefa`
- **triggers** adicionado (18): `public.atraso_pendente_do_gestor.zz_exclusao_logica`, `public.atraso_pendente_do_gestor.zz_exclusao_logica_inicio`, `public.atraso_pendente_do_gestor.zz_exclusao_logica_sem_esvaziar`, `public.atraso_pendente_do_gestor.zz_exclusao_logica_uma_por_vez`, `public.extrato_pontos.extrato_pontos_sem_update`, `public.extrato_pontos.zz_exclusao_logica`, `public.extrato_pontos.zz_exclusao_logica_inicio`, `public.extrato_pontos.zz_exclusao_logica_sem_esvaziar`, `public.extrato_pontos.zz_exclusao_logica_uma_por_vez`, `public.indicadores_360_chaves.zz_exclusao_logica`, `public.indicadores_360_chaves.zz_exclusao_logica_inicio`, `public.indicadores_360_chaves.zz_exclusao_logica_sem_esvaziar`, `public.indicadores_360_chaves.zz_exclusao_logica_uma_por_vez`, `public.pesos_tarefa.pesos_tarefa_guarda`, `public.pesos_tarefa.zz_exclusao_logica`, `public.pesos_tarefa.zz_exclusao_logica_inicio`, `public.pesos_tarefa.zz_exclusao_logica_sem_esvaziar`, `public.pesos_tarefa.zz_exclusao_logica_uma_por_vez`

## 2026-12-29 22:09 UTC

- **functions** alterado (2): `public.aplicar_trilha_exclusao()`, `public.has_role(_user_id uuid, _role app_role)`

## 2026-12-29 21:29 UTC

- **functions** alterado (2): `public.aplicar_trilha_exclusao()`, `public.has_role(_user_id uuid, _role app_role)`

## 2026-12-29 17:18 UTC

- **functions** alterado (1): `public.send_checkin_reminders()`
- **migrations** adicionado (1): `20261301500000_lembrete_de_ponto_na_tabela_real`

## 2026-12-29 17:07 UTC

- **functions** alterado (1): `public.user_wants_in_app_notification(_user_id uuid, _type text)`

## 2026-12-29 16:40 UTC

- **functions** alterado (21): `public._two_factor_guarda_porta_de_valor()`, `public._two_factor_sessao_atual()`, `public._two_factor_sessao_liberada()`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.certificado_ao_concluir_trilha()`, `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.enqueue_push(p_user_id uuid, p_type text, p_title text, p_message text, p_dedupe_key text, p_url text, p_data jsonb)`, `public.ensure_mission_progress(p_user_id uuid, p_mission_id uuid)`, `public.give_kudos(p_to_user_id uuid, p_message text, p_badge_id uuid, p_is_public boolean)`, `public.handle_new_user()`, `public.has_role(_user_id uuid, _role app_role)`, `public.notifications_enfileira_push()`, `public.purchase_shop_reward(p_reward_id uuid, p_quantity integer, p_request_id uuid)`, `public.send_checkin_reminders()`, `public.send_pdi_due_reminders()`, `public.tg_kudos_apagado()`, `public.tipo_ja_enfileira_push(_type text)`, `public.two_factor_exigir_sessao_verificada()`, `public.user_combo_do_cliente_zerado()`, `public.user_wants_in_app_notification(_user_id uuid, _type text)`

## 2026-12-29 16:25 UTC

- **colunas** adicionado (11): `public.registros_excluidos.dados`, `public.registros_excluidos.excluido_em`, `public.registros_excluidos.excluido_por`, `public.registros_excluidos.id`, `public.registros_excluidos.lote`, `public.registros_excluidos.origem`, `public.registros_excluidos.registro_id`, `public.registros_excluidos.restaurado_em`, `public.registros_excluidos.restaurado_por`, `public.registros_excluidos.sem_conteudo`, `public.registros_excluidos.tabela`
- **constraints** adicionado (1): `public.registros_excluidos.registros_excluidos_pkey`
- **cron jobs** adicionado (2): `84:checkin_reminder_diario`, `85:pdi_due_reminder_diario`
- **functions** adicionado (17): `public._two_factor_sessao_liberada()`, `public.aplicar_trilha_exclusao()`, `public.arquivar_registro_excluido()`, `public.barrar_exclusao_em_massa()`, `public.barrar_truncate()`, `public.certificado_ao_concluir_trilha()`, `public.listar_registros_excluidos(p_tabela text, p_antes_de bigint, p_limite integer)`, `public.modelos_de_notificacao_com_emissor()`, `public.notifications_enfileira_push()`, `public.purchase_shop_reward_com_teto(p_reward_id uuid, p_quantity integer, p_request_id uuid, p_total_maximo integer)`, `public.registros_excluidos_imutavel()`, `public.restaurar_registro_excluido(p_id bigint)`, `public.send_checkin_reminders()`, `public.send_pdi_due_reminders()`, `public.tg_kudos_apagado()`, `public.tipo_ja_enfileira_push(_type text)`, `public.user_combo_do_cliente_zerado()`
- **functions** alterado (18): `public._two_factor_guarda_porta_de_valor()`, `public._two_factor_sessao_atual()`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.advance_mission(p_user_id uuid, p_metric_key text, p_increment integer)`, `public.attendance_check_in()`, `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.enqueue_push(p_user_id uuid, p_type text, p_title text, p_message text, p_dedupe_key text, p_url text, p_data jsonb)`, `public.give_kudos(p_to_user_id uuid, p_message text, p_badge_id uuid, p_is_public boolean)`, `public.handle_new_user()`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_org_admin(_user_id uuid, _org_id uuid)`, `public.nome_de_perfil_a_partir_do_email(p_email text)`, `public.pode_revisar_reset_senha(p_alvo uuid)`, `public.purchase_shop_reward(p_reward_id uuid, p_quantity integer, p_request_id uuid)`, `public.send_climate_survey_reminders()`, `public.set_certificate_identity()`, `public.two_factor_exigir_sessao_verificada()`, `public.user_wants_in_app_notification(_user_id uuid, _type text)`
- **grants** adicionado (1): `public.registros_excluidos:service_role`
- **grants** alterado (3): `public.shop_promotions:authenticated`, `public.shop_rewards:authenticated`, `public.user_combos:authenticated`
- **indexes** adicionado (3): `public.idx_registros_excluidos_lote`, `public.idx_registros_excluidos_tabela`, `public.registros_excluidos_pkey`
- **lints** adicionado (3): `rpc_anon_executable:public.modelos_de_notificacao_com_emissor()`, `rpc_anon_executable:public.send_checkin_reminders()`, `rpc_anon_executable:public.send_pdi_due_reminders()`
- **migrations** adicionado (17): `20261229120000_ponte_notificacao_push`, `20261229140000_semente_das_missoes_de_departamento`, `20261229150000_modelos_de_notificacao_ligados_ao_evento`, `20261229160000_corrige_tipo_dos_avisos_de_pesquisa`, `20261300100000_ledger_das_aplicacoes_manuais`, `20261300200000_departamento_do_colaborador_na_tela_do_aviso`, `20261300300000_motivo_da_falha_do_envio`, `20261300400000_premio_do_desafio_credita_pelo_evento`, `20261300500000_guarda_do_add_coins`, `20261300600000_funcoes_antigas_do_kit_fechadas`, `20261301100000_exclusao_logica_com_trilha`, `20261301100100_combo_calculado_no_servidor`, `20261301200000_dois_fatores_nas_acoes_de_admin`, `20261301200100_loja_admin_volta_a_gravar`, `20261301200200_resgate_nao_cobra_acima_do_exibido`, `20261301300000_missao_e_kudos_sem_forja`, `20261301400000_certificado_pelo_servidor`
- **migrations** removido (6): `20261300100000_`, `20261300200000_`, `20261300300000_`, `20261300400000_`, `20261300500000_`, `20261300600000_`
- **policies (RLS)** adicionado (1): `public.registros_excluidos.registros_excluidos_sem_acesso_direto`
- **policies (RLS)** alterado (1): `public.user_certifications.Authenticated insert certifications`
- **tabelas** adicionado (1): `public.registros_excluidos`
- **triggers** adicionado (1006): `public.achievements.zz_exclusao_logica`, `public.achievements.zz_exclusao_logica_inicio`, `public.achievements.zz_exclusao_logica_sem_esvaziar`, `public.achievements.zz_exclusao_logica_uma_por_vez`, `public.action_plan_items.zz_exclusao_logica`, `public.action_plan_items.zz_exclusao_logica_inicio`, `public.action_plan_items.zz_exclusao_logica_sem_esvaziar`, `public.action_plan_items.zz_exclusao_logica_uma_por_vez`, `public.action_plan_updates.zz_exclusao_logica`, `public.action_plan_updates.zz_exclusao_logica_inicio`, `public.action_plan_updates.zz_exclusao_logica_sem_esvaziar`, `public.action_plan_updates.zz_exclusao_logica_uma_por_vez`, `public.action_plans.zz_exclusao_logica`, `public.action_plans.zz_exclusao_logica_inicio`, `public.action_plans.zz_exclusao_logica_sem_esvaziar`, `public.action_plans.zz_exclusao_logica_uma_por_vez`, `public.activity_comments.zz_exclusao_logica`, `public.activity_comments.zz_exclusao_logica_inicio`, `public.activity_comments.zz_exclusao_logica_sem_esvaziar`, `public.activity_comments.zz_exclusao_logica_uma_por_vez`, `public.activity_reactions.zz_exclusao_logica`, `public.activity_reactions.zz_exclusao_logica_inicio`, `public.activity_reactions.zz_exclusao_logica_sem_esvaziar`, `public.activity_reactions.zz_exclusao_logica_uma_por_vez`, `public.ai_coach_messages.zz_exclusao_logica`, `public.ai_coach_messages.zz_exclusao_logica_inicio`, `public.ai_coach_messages.zz_exclusao_logica_sem_esvaziar`, `public.ai_coach_messages.zz_exclusao_logica_uma_por_vez`, `public.ai_course_jobs.zz_exclusao_logica`, `public.ai_course_jobs.zz_exclusao_logica_inicio`, `public.ai_course_jobs.zz_exclusao_logica_sem_esvaziar`, `public.ai_course_jobs.zz_exclusao_logica_uma_por_vez`, `public.announcement_reactions.zz_exclusao_logica`, `public.announcement_reactions.zz_exclusao_logica_inicio`, `public.announcement_reactions.zz_exclusao_logica_sem_esvaziar`, `public.announcement_reactions.zz_exclusao_logica_uma_por_vez`, `public.announcement_reads.zz_exclusao_logica`, `public.announcement_reads.zz_exclusao_logica_inicio`, `public.announcement_reads.zz_exclusao_logica_sem_esvaziar`, `public.announcement_reads.zz_exclusao_logica_uma_por_vez` … (+966)

## 2026-12-29 03:35 UTC

- **functions** alterado (24): `public._two_factor_guarda_porta_de_valor()`, `public._two_factor_sessao_atual()`, `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.advance_mission(p_user_id uuid, p_metric_key text, p_increment integer)`, `public.attendance_check_in()`, `public.complete_trail_module(p_module_id uuid, p_score integer)`, `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.ensure_mission_progress(p_user_id uuid, p_mission_id uuid)`, `public.generate_certificate_code()`, `public.give_kudos(p_to_user_id uuid, p_message text, p_badge_id uuid, p_is_public boolean)`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_org_admin(_user_id uuid, _org_id uuid)`, `public.mission_period(p_cadence text)`, `public.onboarding_step_rewards()`, `public.pode_revisar_reset_senha(p_alvo uuid)`, `public.purchase_shop_reward(p_reward_id uuid, p_quantity integer, p_request_id uuid)`, `public.rbac_set_role_permissions(p_role_id uuid, p_permission_ids uuid[])`, `public.set_certificate_identity()`, `public.sync_trail_progress(p_trail_id uuid)`, `public.trail_enrollment_progresso_real()`, `public.two_factor_exigir_sessao_verificada()`, `public.verify_certificate(_code text)`

## 2026-12-27 17:39 UTC

- **config: auth_config** adicionado (1): `auth_config`

## 2026-12-27 17:22 UTC

- **config: auth_config** removido (1): `auth_config`

## 2026-12-26 20:03 UTC

- **functions** alterado (1): `public.admin_profile_directory()`

## 2026-12-26 19:46 UTC

- **functions** alterado (1): `public.get_weekly_goals()`

## 2026-12-26 19:36 UTC

- **edge functions** alterado (11): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `tarefa-eventos`, `webhook-health-monitor`, `zapp-mensagens`, `zapp-mensagens-canal`
- **functions** adicionado (1): `public.get_weekly_goals()`
- **migrations** adicionado (1): `20261301000000_metas_da_semana_no_servidor`

## 2026-12-26 19:24 UTC

- **edge functions** alterado (21): `admin-alerts`, `ai-coach`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `tarefa-eventos`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`, `zapp-mensagens`, `zapp-mensagens-canal`

## 2026-12-26 18:52 UTC

- **edge functions** alterado (1): `webhook-health-monitor`

## 2026-12-26 02:46 UTC

- **edge functions** alterado (11): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `tarefa-eventos`, `webhook-health-monitor`, `zapp-mensagens`, `zapp-mensagens-canal`

## 2026-12-26 01:57 UTC

- **edge functions** alterado (17): `ai-coach`, `burn-rate-monitor`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `tarefa-eventos`, `trail-recommendations`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`, `zapp-mensagens`, `zapp-mensagens-canal`

## 2026-12-26 01:02 UTC

- **edge functions** alterado (1): `zapp-mensagens-canal`

## 2026-12-26 00:22 UTC

- **edge functions** alterado (3): `tarefa-eventos`, `webhook-health-monitor`, `zapp-mensagens`
- **functions** alterado (2): `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.give_kudos(p_to_user_id uuid, p_message text, p_badge_id uuid, p_is_public boolean)`

## 2026-12-26 00:13 UTC

- **grants** alterado (1): `public.kudos:authenticated`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.kudos.Authenticated users can give kudos`
- **migrations** adicionado (1): `20261300900000_kudos_so_pela_rpc`
- **policies (RLS)** removido (1): `public.kudos.Authenticated users can give kudos`

## 2026-12-25 13:35 UTC

- **cron jobs** alterado (4): `10:cleanup-query-telemetry`, `21:daily-cleanup-security-logs-30d`, `3:cleanup-old-security-logs`, `9:cleanup-webhook-logs`
- **functions** alterado (1): `public.snapshot_push_outbox_health()`
- **migrations** adicionado (1): `20261300800000_pausa_rotinas_de_expurgo`

## 2026-12-24 12:00 UTC

- **config: network_restrictions** adicionado (1): `network_restrictions`
- **config: pooler_config** adicionado (1): `pooler_config`
- **config: storage_config** adicionado (1): `storage_config`

## 2026-12-24 11:46 UTC

- **config: network_restrictions** removido (1): `network_restrictions`
- **config: pooler_config** removido (1): `pooler_config`
- **config: storage_config** removido (1): `storage_config`

## 2026-12-23 11:13 UTC

- **edge functions** alterado (3): `dispatch-critical-alert`, `tarefa-eventos`, `zapp-mensagens`

## 2026-12-22 23:12 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`

## 2026-12-22 22:08 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`

## 2026-12-21 18:42 UTC

- **edge functions** alterado (11): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `tarefa-eventos`, `webhook-health-monitor`, `zapp-mensagens`, `zapp-mensagens-canal`
- **functions** alterado (2): `public._require_admin()`, `public.cleanup_old_security_logs(p_days_to_keep integer)`

## 2026-12-21 18:21 UTC

- **edge functions** alterado (15): `admin-alerts`, `ai-coach`, `ai-course-builder`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `generate-quiz-questions`, `reward-approval-review`, `tarefa-eventos`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-ping`, `zapp-mensagens`

## 2026-12-21 17:32 UTC

- **edge functions** alterado (25): `admin-alerts`, `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-device-revoked`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `send-campaign-push`, `tarefa-eventos`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`, `zapp-mensagens`, `zapp-mensagens-canal`

## 2026-12-21 15:25 UTC

- **edge functions** alterado (25): `admin-alerts`, `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-device-revoked`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `send-campaign-push`, `tarefa-eventos`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`, `zapp-mensagens`, `zapp-mensagens-canal`

## 2026-12-21 11:13 UTC

- **colunas** removido (27): `public.bitrix24_sync_mappings.bitrix_entity_type`, `public.bitrix24_sync_mappings.bitrix_id`, `public.bitrix24_sync_mappings.created_at`, `public.bitrix24_sync_mappings.entity_type`, `public.bitrix24_sync_mappings.id`, `public.bitrix24_sync_mappings.last_synced_at`, `public.bitrix24_sync_mappings.local_id`, `public.bitrix24_sync_mappings.metadata`, `public.bitrix24_sync_mappings.sync_status`, `public.bitrix24_sync_mappings.updated_at`, `public.bitrix24_tokens.access_token`, `public.bitrix24_tokens.created_at`, `public.bitrix24_tokens.domain`, `public.bitrix24_tokens.expires_at`, `public.bitrix24_tokens.id`, `public.bitrix24_tokens.member_id`, `public.bitrix24_tokens.refresh_token`, `public.bitrix24_tokens.updated_at`, `public.bitrix24_tokens.user_id`, `public.bitrix24_webhook_logs.created_at`, `public.bitrix24_webhook_logs.error_message`, `public.bitrix24_webhook_logs.event_type`, `public.bitrix24_webhook_logs.id`, `public.bitrix24_webhook_logs.payload`, `public.bitrix24_webhook_logs.processed`, `public.task_scores.bitrix_metadata`, `public.task_scores.bitrix_task_id`
- **colunas** alterado (1): `public.task_scores.source`
- **constraints** removido (5): `public.bitrix24_sync_mappings.bitrix24_sync_mappings_entity_type_local_id_bitrix_entity_t_key`, `public.bitrix24_sync_mappings.bitrix24_sync_mappings_pkey`, `public.bitrix24_tokens.bitrix24_tokens_pkey`, `public.bitrix24_tokens.bitrix24_tokens_user_id_key`, `public.bitrix24_webhook_logs.bitrix24_webhook_logs_pkey`
- **functions** alterado (2): `public.cleanup_old_security_logs(p_days_to_keep integer)`, `public.update_updated_at_column()`
- **grants** removido (6): `public.bitrix24_sync_mappings:authenticated`, `public.bitrix24_sync_mappings:service_role`, `public.bitrix24_tokens:authenticated`, `public.bitrix24_tokens:service_role`, `public.bitrix24_webhook_logs:authenticated`, `public.bitrix24_webhook_logs:service_role`
- **indexes** removido (8): `public.bitrix24_sync_mappings_entity_type_local_id_bitrix_entity_t_key`, `public.bitrix24_sync_mappings_pkey`, `public.bitrix24_tokens_pkey`, `public.bitrix24_tokens_user_id_key`, `public.bitrix24_webhook_logs_pkey`, `public.idx_bitrix24_sync_bitrix_id`, `public.idx_bitrix24_sync_status`, `public.idx_bitrix24_webhook_logs_processed_created`
- **lints** removido (5): `policy_auth_fn_not_wrapped:public.bitrix24_sync_mappings.Admins and managers can view sync mappings`, `policy_auth_fn_not_wrapped:public.bitrix24_sync_mappings.Admins can manage sync mappings`, `policy_auth_fn_not_wrapped:public.bitrix24_tokens.Admins can manage bitrix tokens`, `policy_auth_fn_not_wrapped:public.bitrix24_webhook_logs.Admins can view webhook logs`, `policy_auth_fn_not_wrapped:public.bitrix24_webhook_logs.Authenticated insert webhook logs`
- **migrations** adicionado (1): `20261300700000_fora_bitrix24_kit_assume_tarefas`
- **policies (RLS)** removido (5): `public.bitrix24_sync_mappings.Admins and managers can view sync mappings`, `public.bitrix24_sync_mappings.Admins can manage sync mappings`, `public.bitrix24_tokens.Admins can manage bitrix tokens`, `public.bitrix24_webhook_logs.Admins can view webhook logs`, `public.bitrix24_webhook_logs.Authenticated insert webhook logs`
- **tabelas** removido (3): `public.bitrix24_sync_mappings`, `public.bitrix24_tokens`, `public.bitrix24_webhook_logs`
- **triggers** removido (2): `public.bitrix24_sync_mappings.update_bitrix24_sync_mappings_updated_at`, `public.bitrix24_tokens.update_bitrix24_tokens_updated_at`

## 2026-12-17 04:59 UTC

- **edge functions** alterado (11): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `tarefa-eventos`, `webhook-health-monitor`, `zapp-mensagens`, `zapp-mensagens-canal`
- **functions** alterado (6): `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.complete_external_task(p_external_system text, p_external_id text, p_status text, p_metadata jsonb)`, `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.minhas_tarefas_externas()`, `public.process_external_task(p_external_task_id uuid)`
- **migrations** adicionado (6): `20261300100000_`, `20261300200000_`, `20261300300000_`, `20261300400000_`, `20261300500000_`, `20261300600000_`

## 2026-12-17 04:25 UTC

- **functions** alterado (3): `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.complete_external_task(p_external_system text, p_external_id text, p_status text, p_metadata jsonb)`, `public.process_external_task(p_external_task_id uuid)`

## 2026-12-17 02:34 UTC

- **edge functions** alterado (1): `zapp-mensagens`

## 2026-12-17 02:09 UTC

- **edge functions** alterado (1): `zapp-mensagens`

## 2026-12-17 01:36 UTC

- **edge functions** alterado (2): `ai-coach`, `zapp-mensagens`

## 2026-12-16 23:41 UTC

- **colunas** adicionado (1): `public.user_challenges.completed_by`
- **functions** alterado (7): `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.advance_challenge(p_type text, p_increment integer)`, `public.avancar_desafio_do_usuario(p_user uuid, p_type text, p_increment integer)`, `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.onboarding_step_rewards()`

## 2026-12-16 23:14 UTC

- **edge functions** alterado (2): `ai-coach`, `zapp-mensagens`

## 2026-12-16 21:59 UTC

- **edge functions** alterado (1): `zapp-mensagens`

## 2026-12-16 21:13 UTC

- **edge functions** alterado (13): `admin-alerts`, `ai-coach`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `generate-quiz-questions`, `tarefa-eventos`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-ping`, `zapp-mensagens`

## 2026-12-16 20:15 UTC

- **colunas** adicionado (1): `public.zapp_mensagens.saiu_do_servidor`

## 2026-12-16 19:35 UTC

- **functions** alterado (4): `public.has_role(_user_id uuid, _role app_role)`, `public.zapp_colaboradores_do_departamento()`, `public.zapp_grupo_do_colaborador(_usuario_id uuid)`, `public.zapp_grupo_do_departamento(_departamento_id uuid)`

## 2026-12-16 19:09 UTC

- **config: storage_config** alterado (1): `storage_config`

## 2026-12-16 15:11 UTC

- **edge functions** alterado (23): `admin-alerts`, `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `tarefa-eventos`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`, `zapp-mensagens`, `zapp-mensagens-canal`

## 2026-12-16 13:17 UTC

- **edge functions** alterado (25): `admin-alerts`, `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-device-revoked`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `send-campaign-push`, `tarefa-eventos`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`, `zapp-mensagens`, `zapp-mensagens-canal`

## 2026-12-16 12:51 UTC

- **migrations** adicionado (1): `20261300000000_funcoes_antigas_do_aviso_fechadas_para_anon`

## 2026-12-16 12:17 UTC

- **functions** alterado (2): `public.zapp_destinos_do_colaborador(_usuario_id uuid)`, `public.zapp_grupo_do_colaborador(_usuario_id uuid)`
- **lints** removido (2): `rpc_anon_executable:public.zapp_destinos_do_colaborador(_usuario_id uuid)`, `rpc_anon_executable:public.zapp_grupo_do_colaborador(_usuario_id uuid)`

## 2026-12-16 11:54 UTC

- **cron jobs** adicionado (1): `78:zapp-mensagens-pendentes-5min`
- **cron jobs** removido (1): `72:zapp-mensagens-pendentes-5min`
- **edge functions** alterado (11): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `tarefa-eventos`, `webhook-health-monitor`, `zapp-mensagens`, `zapp-mensagens-canal`
- **functions** alterado (5): `public.zapp_colaboradores_do_departamento()`, `public.zapp_definir_opt_out_sem_conta(_suprimir boolean)`, `public.zapp_destinos_do_sem_conta(_colaborador_id uuid)`, `public.zapp_grupo_do_departamento(_departamento_id uuid)`, `public.zapp_meu_opt_out_sem_conta()`
- **grants** alterado (1): `public.colaboradores_sem_conta:authenticated`
- **lints** removido (5): `rpc_anon_executable:public.zapp_colaboradores_do_departamento()`, `rpc_anon_executable:public.zapp_definir_opt_out_sem_conta(_suprimir boolean)`, `rpc_anon_executable:public.zapp_destinos_do_sem_conta(_colaborador_id uuid)`, `rpc_anon_executable:public.zapp_grupo_do_departamento(_departamento_id uuid)`, `rpc_anon_executable:public.zapp_meu_opt_out_sem_conta()`
- **migrations** adicionado (3): `20261297000000_aviso_ao_colaborador_sem_conta`, `20261298000000_cron_do_aviso_com_timeout_declarado`, `20261299000000_timeout_declarado_dos_jobs_internos`

## 2026-12-16 11:14 UTC

- **colunas** adicionado (17): `_internal.migration_log.aplicada_em`, `_internal.migration_log.arquivo`, `_internal.migration_log.origem`, `_internal.migration_log.versao`, `public.colaboradores_sem_conta.ativo`, `public.colaboradores_sem_conta.created_at`, `public.colaboradores_sem_conta.departamento_id`, `public.colaboradores_sem_conta.dp_colaborador_id`, `public.colaboradores_sem_conta.email`, `public.colaboradores_sem_conta.id`, `public.colaboradores_sem_conta.nome`, `public.colaboradores_sem_conta.opt_out_grupo`, `public.colaboradores_sem_conta.origem`, `public.colaboradores_sem_conta.telefone_e164`, `public.colaboradores_sem_conta.updated_at`, `public.colaboradores_sem_conta.user_id`, `public.zapp_mensagens.colaborador_sem_conta_id`
- **constraints** adicionado (9): `_internal.migration_log.migration_log_pkey`, `public.colaboradores_sem_conta.colaboradores_sem_conta_departamento_id_fkey`, `public.colaboradores_sem_conta.colaboradores_sem_conta_dp_colaborador_id_key`, `public.colaboradores_sem_conta.colaboradores_sem_conta_email_valido`, `public.colaboradores_sem_conta.colaboradores_sem_conta_nome_tamanho`, `public.colaboradores_sem_conta.colaboradores_sem_conta_pkey`, `public.colaboradores_sem_conta.colaboradores_sem_conta_telefone_e164`, `public.colaboradores_sem_conta.colaboradores_sem_conta_user_id_fkey`, `public.zapp_mensagens.zapp_mensagens_colaborador_sem_conta_id_fkey`
- **cron jobs** adicionado (1): `72:zapp-mensagens-pendentes-5min`
- **cron jobs** removido (1): `71:zapp-mensagens-pendentes-5min`
- **cron jobs** alterado (5): `30:push-outbox-dispatcher`, `31:burn-rate-monitor-5min`, `32:error-budget-monitor-daily`, `33:security-weekly-digest`, `34:webhook-health-monitor-every-15min`
- **functions** adicionado (5): `public.colaboradores_sem_conta_touch()`, `public.zapp_definir_opt_out_sem_conta(_suprimir boolean)`, `public.zapp_destinos_do_sem_conta(_colaborador_id uuid)`, `public.zapp_grupo_do_departamento(_departamento_id uuid)`, `public.zapp_meu_opt_out_sem_conta()`
- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.zapp_colaboradores_do_departamento()`
- **grants** adicionado (2): `public.colaboradores_sem_conta:authenticated`, `public.colaboradores_sem_conta:service_role`
- **indexes** adicionado (5): `_internal.migration_log_pkey`, `public.colaboradores_sem_conta_departamento_idx`, `public.colaboradores_sem_conta_dp_colaborador_id_key`, `public.colaboradores_sem_conta_email_idx`, `public.colaboradores_sem_conta_pkey`
- **lints** adicionado (8): `fk_without_index:public.colaboradores_sem_conta.colaboradores_sem_conta_user_id_fkey`, `fk_without_index:public.zapp_mensagens.zapp_mensagens_colaborador_sem_conta_id_fkey`, `policy_auth_fn_not_wrapped:public.colaboradores_sem_conta.colaboradores_sem_conta_dono`, `policy_auth_fn_not_wrapped:public.colaboradores_sem_conta.colaboradores_sem_conta_gestor`, `rpc_anon_executable:public.zapp_definir_opt_out_sem_conta(_suprimir boolean)`, `rpc_anon_executable:public.zapp_destinos_do_sem_conta(_colaborador_id uuid)`, `rpc_anon_executable:public.zapp_grupo_do_departamento(_departamento_id uuid)`, `rpc_anon_executable:public.zapp_meu_opt_out_sem_conta()`
- **policies (RLS)** adicionado (2): `public.colaboradores_sem_conta.colaboradores_sem_conta_dono`, `public.colaboradores_sem_conta.colaboradores_sem_conta_gestor`
- **tabelas** adicionado (2): `_internal.migration_log`, `public.colaboradores_sem_conta`
- **triggers** adicionado (1): `public.colaboradores_sem_conta.colaboradores_sem_conta_touch`

## 2026-12-16 03:14 UTC

- **edge functions** alterado (1): `zapp-mensagens`

## 2026-12-16 02:12 UTC

- **edge functions** alterado (1): `zapp-mensagens`

## 2026-12-16 01:22 UTC

- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.zapp_grupo_do_colaborador(_usuario_id uuid)`

## 2026-12-16 00:39 UTC

- **edge functions** alterado (12): `ai-coach`, `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `tarefa-eventos`, `webhook-health-monitor`, `zapp-mensagens`, `zapp-mensagens-canal`

## 2026-12-15 23:40 UTC

- **edge functions** alterado (1): `zapp-mensagens`

## 2026-12-15 20:52 UTC

- **edge functions** alterado (11): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `tarefa-eventos`, `webhook-health-monitor`, `zapp-mensagens`, `zapp-mensagens-canal`
- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.zapp_colaboradores_do_departamento()`
- **grants** alterado (1): `public.colaborador_grupo_suprimento:authenticated`
- **lints** adicionado (2): `policy_auth_fn_not_wrapped:public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_dono_apaga`, `policy_auth_fn_not_wrapped:public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_dono_insere`
- **migrations** adicionado (1): `20261296000000_opt_out_do_aviso_no_grupo_gravavel`
- **policies (RLS)** adicionado (2): `public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_dono_apaga`, `public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_dono_insere`

## 2026-12-15 20:18 UTC

- **edge functions** alterado (11): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `tarefa-eventos`, `webhook-health-monitor`, `zapp-mensagens`, `zapp-mensagens-canal`

## 2026-12-15 19:53 UTC

- **edge functions** alterado (11): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `tarefa-eventos`, `webhook-health-monitor`, `zapp-mensagens`, `zapp-mensagens-canal`
- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.zapp_grupo_do_colaborador(_usuario_id uuid)`

## 2026-12-15 19:26 UTC

- **edge functions** alterado (1): `zapp-mensagens`

## 2026-12-15 18:27 UTC

- **edge functions** alterado (25): `admin-alerts`, `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-device-revoked`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `send-campaign-push`, `tarefa-eventos`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`, `zapp-mensagens`, `zapp-mensagens-canal`

## 2026-12-15 17:28 UTC

- **colunas** adicionado (4): `public.colaborador_grupo_suprimento.created_at`, `public.colaborador_grupo_suprimento.motivo`, `public.colaborador_grupo_suprimento.suprimido_por`, `public.colaborador_grupo_suprimento.usuario_id`
- **colunas** alterado (1): `public.zapp_mensagens.grupo_id`
- **constraints** adicionado (4): `public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_motivo_tamanho`, `public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_pkey`, `public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_suprimido_por_fkey`, `public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_usuario_id_fkey`
- **edge functions** adicionado (1): `zapp-mensagens-canal`
- **edge functions** alterado (24): `admin-alerts`, `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-device-revoked`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `send-campaign-push`, `tarefa-eventos`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`, `zapp-mensagens`
- **functions** adicionado (3): `public.zapp_colaboradores_do_departamento()`, `public.zapp_destinos_do_colaborador(_usuario_id uuid)`, `public.zapp_grupo_do_colaborador(_usuario_id uuid)`
- **functions** alterado (1): `public.has_role(_user_id uuid, _role app_role)`
- **grants** adicionado (2): `public.colaborador_grupo_suprimento:authenticated`, `public.colaborador_grupo_suprimento:service_role`
- **indexes** adicionado (2): `public.colaborador_grupo_suprimento_pkey`, `public.idx_zapp_mensagens_grupo`
- **lints** adicionado (6): `fk_without_index:public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_suprimido_por_fkey`, `policy_auth_fn_not_wrapped:public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_dono`, `policy_auth_fn_not_wrapped:public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_leitura_gestor`, `rpc_anon_executable:public.zapp_colaboradores_do_departamento()`, `rpc_anon_executable:public.zapp_destinos_do_colaborador(_usuario_id uuid)`, `rpc_anon_executable:public.zapp_grupo_do_colaborador(_usuario_id uuid)`
- **lints** removido (1): `fk_without_index:public.zapp_mensagens.zapp_mensagens_grupo_id_fkey`
- **migrations** adicionado (1): `20261295000000_aviso_por_grupo_do_departamento`
- **policies (RLS)** adicionado (2): `public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_dono`, `public.colaborador_grupo_suprimento.colaborador_grupo_suprimento_leitura_gestor`
- **tabelas** adicionado (1): `public.colaborador_grupo_suprimento`

## 2026-12-15 16:28 UTC

- **edge functions** alterado (23): `admin-alerts`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-device-revoked`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `send-campaign-push`, `tarefa-eventos`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`, `zapp-mensagens`

## 2026-12-15 15:29 UTC

- **colunas** adicionado (44): `public.colaborador_vinculo.dp_colaborador_id`, `public.colaborador_vinculo.email`, `public.colaborador_vinculo.user_id`, `public.colaborador_vinculo.vinculado_em`, `public.colaborador_vinculo.vinculado_por`, `public.economy_grants.revoke_reason`, `public.economy_grants.revoked_at`, `public.evento_inbox.dados`, `public.evento_inbox.efeito`, `public.evento_inbox.evento_id`, `public.evento_inbox.ids`, `public.evento_inbox.ocorrido_em`, `public.evento_inbox.origem`, `public.evento_inbox.processado_em`, `public.evento_inbox.recebido_em`, `public.evento_inbox.tipo`, `public.external_tasks.assignee_user_id`, `public.external_tasks.last_event`, `public.external_tasks.last_evento_id`, `public.external_tasks.origem_tarefa`, `public.external_tasks.reopened_at`, `public.external_tasks.tarefa_dono_id`, `public.external_tasks.versao_dono`, `public.tarefa_evento_estado.atualizado_em`, `public.tarefa_evento_estado.tarefa_dono_id`, `public.tarefa_evento_estado.ultimo_evento_id`, `public.tarefa_evento_estado.ultimo_tipo`, `public.tarefa_evento_estado.versao_aplicada`, `public.tarefa_penalidade_aplicada.aplicada_em`, `public.tarefa_penalidade_aplicada.atraso_horas_uteis`, `public.tarefa_penalidade_aplicada.dia`, `public.tarefa_penalidade_aplicada.evento_id`, `public.tarefa_penalidade_aplicada.tarefa_dono_id`, `public.tarefa_penalidade_aplicada.user_id`, `public.tarefa_penalidade_aplicada.xp_deducted`, `public.tarefa_pontuacao_config.atualizado_em`, `public.tarefa_pontuacao_config.atualizado_por`, `public.tarefa_pontuacao_config.bonus_antecipacao_percent`, `public.tarefa_pontuacao_config.coins_padrao`, `public.tarefa_pontuacao_config.id` … (+4)
- **constraints** adicionado (17): `public.colaborador_vinculo.colaborador_vinculo_pkey`, `public.colaborador_vinculo.colaborador_vinculo_user_id_fkey`, `public.evento_inbox.evento_inbox_pkey`, `public.external_tasks.external_tasks_assignee_user_id_fkey`, `public.external_tasks.external_tasks_reward_teto`, `public.tarefa_evento_estado.tarefa_evento_estado_pkey`, `public.tarefa_penalidade_aplicada.tarefa_penalidade_aplicada_pkey`, `public.tarefa_penalidade_aplicada.tarefa_penalidade_aplicada_user_id_fkey`, `public.tarefa_penalidade_aplicada.tarefa_penalidade_aplicada_xp_deducted_check`, `public.tarefa_pontuacao_config.tarefa_pontuacao_config_bonus_antecipacao_percent_check`, `public.tarefa_pontuacao_config.tarefa_pontuacao_config_coins_padrao_check`, `public.tarefa_pontuacao_config.tarefa_pontuacao_config_id_check`, `public.tarefa_pontuacao_config.tarefa_pontuacao_config_percentual_moedas_em_atraso_check`, `public.tarefa_pontuacao_config.tarefa_pontuacao_config_percentual_xp_em_atraso_check`, `public.tarefa_pontuacao_config.tarefa_pontuacao_config_pkey`, `public.tarefa_pontuacao_config.tarefa_pontuacao_config_xp_padrao_check`, `public.tarefa_pontuacao_config.tarefa_pontuacao_config_xp_por_hora_util_atraso_check`
- **edge functions** adicionado (1): `tarefa-eventos`
- **edge functions** alterado (8): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `webhook-health-monitor`, `zapp-mensagens`
- **functions** adicionado (4): `public.aplicar_evento_tarefa(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.colaborador_vinculo_salvar(p_dp_colaborador_id uuid, p_email text)`, `public.minhas_tarefas_externas()`, `public.tarefa_pontuacao_salvar(p_xp_padrao integer, p_coins_padrao integer, p_xp_por_hora_util_atraso integer, p_bonus_antecipacao_percent integer, p_percentual_xp_em_atraso integer, p_percentual_moedas_em_atraso integer)`
- **functions** alterado (4): `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.has_role(_user_id uuid, _role app_role)`, `public.onboarding_step_rewards()`
- **grants** adicionado (7): `public.colaborador_vinculo:authenticated`, `public.colaborador_vinculo:service_role`, `public.evento_inbox:service_role`, `public.tarefa_evento_estado:service_role`, `public.tarefa_penalidade_aplicada:service_role`, `public.tarefa_pontuacao_config:authenticated`, `public.tarefa_pontuacao_config:service_role`
- **indexes** adicionado (8): `public.colaborador_vinculo_pkey`, `public.colaborador_vinculo_user_idx`, `public.evento_inbox_pkey`, `public.evento_inbox_tipo_idx`, `public.external_tasks_dono_idx`, `public.tarefa_evento_estado_pkey`, `public.tarefa_penalidade_aplicada_pkey`, `public.tarefa_pontuacao_config_pkey`
- **lints** adicionado (6): `fk_without_index:public.external_tasks.external_tasks_assignee_user_id_fkey`, `fk_without_index:public.tarefa_penalidade_aplicada.tarefa_penalidade_aplicada_user_id_fkey`, `policy_auth_fn_not_wrapped:public.colaborador_vinculo.colaborador_vinculo_gestor`, `rls_no_policies:public.evento_inbox`, `rls_no_policies:public.tarefa_evento_estado`, `rls_no_policies:public.tarefa_penalidade_aplicada`
- **migrations** adicionado (1): `20261294000000_receptor_tarefas_do_kit`
- **policies (RLS)** adicionado (2): `public.colaborador_vinculo.colaborador_vinculo_gestor`, `public.tarefa_pontuacao_config.tarefa_pontuacao_config_leitura`
- **tabelas** adicionado (5): `public.colaborador_vinculo`, `public.evento_inbox`, `public.tarefa_evento_estado`, `public.tarefa_penalidade_aplicada`, `public.tarefa_pontuacao_config`

## 2026-12-15 15:17 UTC

- **roles** adicionado (1): `cli_login_postgres`

## 2026-12-15 13:17 UTC

- **config: storage_config** alterado (1): `storage_config`

## 2026-12-15 10:51 UTC

- **edge functions** alterado (9): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `webhook-health-monitor`, `zapp-mensagens`

## 2026-12-15 08:33 UTC

- **edge functions** alterado (9): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `webhook-health-monitor`, `zapp-mensagens`

## 2026-12-15 07:39 UTC

- **edge functions** alterado (1): `zapp-mensagens`

## 2026-12-15 07:22 UTC

- **edge functions** alterado (1): `zapp-mensagens`

## 2026-12-15 06:47 UTC

- **edge functions** alterado (1): `zapp-mensagens`

## 2026-12-15 06:29 UTC

- **edge functions** alterado (23): `admin-alerts`, `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-device-revoked`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `send-campaign-push`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`, `zapp-mensagens`

## 2026-12-15 05:42 UTC

- **edge functions** alterado (9): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `webhook-health-monitor`, `zapp-mensagens`

## 2026-12-15 05:10 UTC

- **edge functions** alterado (19): `admin-alerts`, `ai-coach`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`, `zapp-mensagens`

## 2026-12-15 03:35 UTC

- **colunas** adicionado (24): `public.zapp_grupos_trabalho.ativo`, `public.zapp_grupos_trabalho.created_at`, `public.zapp_grupos_trabalho.departamento_id`, `public.zapp_grupos_trabalho.group_key`, `public.zapp_grupos_trabalho.id`, `public.zapp_grupos_trabalho.jid`, `public.zapp_grupos_trabalho.nome`, `public.zapp_grupos_trabalho.observacao`, `public.zapp_grupos_trabalho.updated_at`, `public.zapp_mensagens.canal`, `public.zapp_mensagens.created_at`, `public.zapp_mensagens.departamento_id`, `public.zapp_mensagens.destino`, `public.zapp_mensagens.destino_nome`, `public.zapp_mensagens.erro`, `public.zapp_mensagens.grupo_id`, `public.zapp_mensagens.id`, `public.zapp_mensagens.id_externo`, `public.zapp_mensagens.notificacao_id`, `public.zapp_mensagens.solicitante_id`, `public.zapp_mensagens.status`, `public.zapp_mensagens.texto`, `public.zapp_mensagens.updated_at`, `public.zapp_mensagens.usuario_id`
- **constraints** adicionado (17): `public.zapp_grupos_trabalho.zapp_grupos_trabalho_chave_formato`, `public.zapp_grupos_trabalho.zapp_grupos_trabalho_departamento_id_fkey`, `public.zapp_grupos_trabalho.zapp_grupos_trabalho_group_key_unico`, `public.zapp_grupos_trabalho.zapp_grupos_trabalho_jid_formato`, `public.zapp_grupos_trabalho.zapp_grupos_trabalho_nome_tamanho`, `public.zapp_grupos_trabalho.zapp_grupos_trabalho_nome_unico`, `public.zapp_grupos_trabalho.zapp_grupos_trabalho_pkey`, `public.zapp_mensagens.zapp_mensagens_canal_check`, `public.zapp_mensagens.zapp_mensagens_departamento_id_fkey`, `public.zapp_mensagens.zapp_mensagens_destino_coerente`, `public.zapp_mensagens.zapp_mensagens_grupo_id_fkey`, `public.zapp_mensagens.zapp_mensagens_notificacao_id_fkey`, `public.zapp_mensagens.zapp_mensagens_pkey`, `public.zapp_mensagens.zapp_mensagens_solicitante_id_fkey`, `public.zapp_mensagens.zapp_mensagens_status_check`, `public.zapp_mensagens.zapp_mensagens_texto_check`, `public.zapp_mensagens.zapp_mensagens_usuario_id_fkey`
- **cron jobs** adicionado (1): `71:zapp-mensagens-pendentes-5min`
- **edge functions** alterado (9): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `webhook-health-monitor`, `zapp-mensagens`
- **functions** alterado (1): `public.update_updated_at_column()`
- **grants** adicionado (4): `public.zapp_grupos_trabalho:authenticated`, `public.zapp_grupos_trabalho:service_role`, `public.zapp_mensagens:authenticated`, `public.zapp_mensagens:service_role`
- **indexes** adicionado (7): `public.zapp_grupos_trabalho_group_key_unico`, `public.zapp_grupos_trabalho_nome_unico`, `public.zapp_grupos_trabalho_pkey`, `public.zapp_mensagens_created_at_idx`, `public.zapp_mensagens_notificacao_unica`, `public.zapp_mensagens_pendentes_idx`, `public.zapp_mensagens_pkey`
- **lints** adicionado (11): `fk_without_index:public.zapp_grupos_trabalho.zapp_grupos_trabalho_departamento_id_fkey`, `fk_without_index:public.zapp_mensagens.zapp_mensagens_departamento_id_fkey`, `fk_without_index:public.zapp_mensagens.zapp_mensagens_grupo_id_fkey`, `fk_without_index:public.zapp_mensagens.zapp_mensagens_solicitante_id_fkey`, `fk_without_index:public.zapp_mensagens.zapp_mensagens_usuario_id_fkey`, `policy_auth_fn_not_wrapped:public.zapp_grupos_trabalho.grupos zapp atualizacao gestao`, `policy_auth_fn_not_wrapped:public.zapp_grupos_trabalho.grupos zapp exclusao admin`, `policy_auth_fn_not_wrapped:public.zapp_grupos_trabalho.grupos zapp insercao gestao`, `policy_auth_fn_not_wrapped:public.zapp_grupos_trabalho.grupos zapp leitura gestao`, `policy_auth_fn_not_wrapped:public.zapp_mensagens.mensagens zapp leitura gestao`, `policy_auth_fn_not_wrapped:public.zapp_mensagens.mensagens zapp leitura propria`
- **migrations** adicionado (3): `20261290000000_check_de_nome_do_perfil`, `20261292000000_mensagens_zapp_web_v2`, `20261293000000_cron_zapp_mensagens_pendentes`
- **policies (RLS)** adicionado (6): `public.zapp_grupos_trabalho.grupos zapp atualizacao gestao`, `public.zapp_grupos_trabalho.grupos zapp exclusao admin`, `public.zapp_grupos_trabalho.grupos zapp insercao gestao`, `public.zapp_grupos_trabalho.grupos zapp leitura gestao`, `public.zapp_mensagens.mensagens zapp leitura gestao`, `public.zapp_mensagens.mensagens zapp leitura propria`
- **tabelas** adicionado (2): `public.zapp_grupos_trabalho`, `public.zapp_mensagens`
- **triggers** adicionado (2): `public.zapp_grupos_trabalho.trg_zapp_grupos_trabalho_updated_at`, `public.zapp_mensagens.trg_zapp_mensagens_updated_at`

## 2026-12-15 03:23 UTC

- **edge functions** adicionado (1): `zapp-mensagens`
- **edge functions** alterado (18): `admin-alerts`, `ai-coach`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`

## 2026-12-15 03:01 UTC

- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.update_updated_at_column()`

## 2026-12-15 01:55 UTC

- **edge functions** alterado (8): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `webhook-health-monitor`

## 2026-12-15 01:35 UTC

- **edge functions** alterado (9): `ai-course-builder`, `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `webhook-health-monitor`

## 2026-12-15 00:04 UTC

- **functions** alterado (1): `public.nome_de_perfil_a_partir_do_email(p_email text)`
- **migrations** adicionado (1): `20261291000000_check_de_nome_do_perfil_sem_quebrar_cadastro`

## 2026-12-14 21:38 UTC

- **constraints** adicionado (1): `public.profiles.profiles_display_name_tamanho_check`
- **functions** adicionado (1): `public.nome_de_perfil_a_partir_do_email(p_email text)`
- **functions** alterado (1): `public.handle_new_user()`

## 2026-12-14 19:05 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`

## 2026-12-14 18:31 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`

## 2026-12-14 17:13 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`

## 2026-12-14 14:22 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`

## 2026-12-14 11:26 UTC

- **functions** alterado (4): `public.activate_power_up(_slug text)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.has_role(_user_id uuid, _role app_role)`, `public.my_active_power_up()`

## 2026-12-14 11:22 UTC

- **colunas** adicionado (20): `public.power_ups.color`, `public.power_ups.cost_coins`, `public.power_ups.created_at`, `public.power_ups.description`, `public.power_ups.duration_minutes`, `public.power_ups.gradient`, `public.power_ups.icon`, `public.power_ups.id`, `public.power_ups.is_active`, `public.power_ups.multiplier`, `public.power_ups.name`, `public.power_ups.order_index`, `public.power_ups.slug`, `public.user_power_ups.activated_at`, `public.user_power_ups.cost_coins`, `public.user_power_ups.expires_at`, `public.user_power_ups.id`, `public.user_power_ups.multiplier`, `public.user_power_ups.power_up_id`, `public.user_power_ups.user_id`
- **constraints** adicionado (8): `public.power_ups.power_ups_cost_coins_check`, `public.power_ups.power_ups_duration_minutes_check`, `public.power_ups.power_ups_multiplier_check`, `public.power_ups.power_ups_pkey`, `public.power_ups.power_ups_slug_key`, `public.user_power_ups.user_power_ups_pkey`, `public.user_power_ups.user_power_ups_power_up_id_fkey`, `public.user_power_ups.user_power_ups_user_id_fkey`
- **functions** adicionado (2): `public.activate_power_up(_slug text)`, `public.my_active_power_up()`
- **functions** alterado (3): `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.has_role(_user_id uuid, _role app_role)`, `public.penalidade_da_regra(p_penalty_type text, p_xp_base integer, p_coins_base integer, p_user_id uuid)`
- **grants** adicionado (4): `public.power_ups:authenticated`, `public.power_ups:service_role`, `public.user_power_ups:authenticated`, `public.user_power_ups:service_role`
- **indexes** adicionado (4): `public.power_ups_pkey`, `public.power_ups_slug_key`, `public.user_power_ups_pkey`, `public.user_power_ups_user_expira_idx`
- **lints** adicionado (3): `fk_without_index:public.user_power_ups.user_power_ups_power_up_id_fkey`, `policy_auth_fn_not_wrapped:public.power_ups.power_ups ativos para logado`, `policy_auth_fn_not_wrapped:public.user_power_ups.user_power_ups do proprio usuario`
- **migrations** adicionado (1): `20261284000000_power_ups_no_servidor`
- **policies (RLS)** adicionado (2): `public.power_ups.power_ups ativos para logado`, `public.user_power_ups.user_power_ups do proprio usuario`
- **tabelas** adicionado (2): `public.power_ups`, `public.user_power_ups`

## 2026-12-14 11:15 UTC

- **functions** adicionado (4): `public.avancar_desafio_do_usuario(p_user uuid, p_type text, p_increment integer)`, `public.penalidade_da_regra(p_penalty_type text, p_xp_base integer, p_coins_base integer, p_user_id uuid)`, `public.tg_desafio_feedback()`, `public.tg_desafio_semanal()`
- **functions** alterado (7): `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.advance_challenge(p_type text, p_increment integer)`, `public.apply_task_penalty(p_user_id uuid, p_task_score_id uuid, p_penalty_type text, p_xp_deducted integer, p_coins_deducted integer, p_reason text, p_applied_by uuid)`, `public.complete_task_score(p_task_score_id uuid, p_status task_completion_status)`, `public.has_role(_user_id uuid, _role app_role)`, `public.reset_weekly_challenges()`
- **migrations** adicionado (3): `20261286000000_motor_de_penalidades`, `20261287000000_penalidade_manual_pelo_gestor`, `20261289000000_desafios_semanais_avancam_no_servidor`
- **triggers** adicionado (10): `public.attendance_streaks.trg_desafio_checkin`, `public.attendance_streaks.trg_desafio_checkin_insert`, `public.attendance_streaks.trg_desafio_streak`, `public.attendance_streaks.trg_desafio_streak_insert`, `public.feedback_responses.trg_desafio_feedback`, `public.goal_updates.trg_desafio_goal`, `public.kudos.trg_desafio_kudos`, `public.module_progress.trg_desafio_learning`, `public.module_progress.trg_desafio_learning_insert`, `public.pdi_checkins.trg_desafio_pdi`

## 2026-12-13 21:28 UTC

- **config: auth_config** alterado (1): `auth_config`

## 2026-12-13 16:37 UTC

- **functions** alterado (9): `public._grant_badge_internal(p_user uuid, p_key text, p_name text, p_icon text, p_description text, p_category text, p_origem text, p_origem_id text)`, `public._two_factor_consume(p_uid uuid, p_code text)`, `public._two_factor_guarda_porta_de_valor()`, `public._two_factor_limpar_sessoes(p_uid uuid, p_manter_atual boolean)`, `public._two_factor_registrar_sessao(p_uid uuid)`, `public._two_factor_sessao_atual()`, `public.has_role(_user_id uuid, _role app_role)`, `public.quiz_registrar_score(p_quiz_type text, p_question_ids uuid[])`, `public.two_factor_exigir_sessao_verificada()`

## 2026-12-13 16:34 UTC

- **colunas** adicionado (5): `public.two_factor_sessions.expires_at`, `public.two_factor_sessions.id`, `public.two_factor_sessions.session_id`, `public.two_factor_sessions.user_id`, `public.two_factor_sessions.verified_at`
- **constraints** adicionado (3): `public.two_factor_sessions.two_factor_sessions_pkey`, `public.two_factor_sessions.two_factor_sessions_user_id_fkey`, `public.two_factor_sessions.two_factor_sessions_user_id_session_id_key`
- **cron jobs** adicionado (1): `70:coleta-telemetria-queries`
- **functions** adicionado (7): `public._two_factor_guarda_porta_de_valor()`, `public._two_factor_limpar_sessoes(p_uid uuid, p_manter_atual boolean)`, `public._two_factor_registrar_sessao(p_uid uuid)`, `public._two_factor_sessao_atual()`, `public.coleta_telemetria_de_queries(p_limite integer)`, `public.quiz_registrar_score(p_quiz_type text, p_question_ids uuid[])`, `public.two_factor_exigir_sessao_verificada()`
- **functions** alterado (6): `public._grant_badge_internal(p_user uuid, p_key text, p_name text, p_icon text, p_description text, p_category text, p_origem text, p_origem_id text)`, `public.get_error_budget_30d(p_webhook_slo numeric, p_api_slo numeric)`, `public.two_factor_confirm_setup(p_code text)`, `public.two_factor_disable(p_code text)`, `public.two_factor_status()`, `public.two_factor_verify(p_code text)`
- **grants** adicionado (1): `public.two_factor_sessions:service_role`
- **grants** removido (2): `public.department_rankings:anon`, `public.user_leagues:anon`
- **grants** alterado (1): `public.quiz_scores:authenticated`
- **indexes** adicionado (3): `public.two_factor_sessions_expira_idx`, `public.two_factor_sessions_pkey`, `public.two_factor_sessions_user_id_session_id_key`
- **lints** adicionado (6): `policy_auth_fn_not_wrapped:public.notification_templates.notification_templates_admin_delete`, `policy_auth_fn_not_wrapped:public.notification_templates.notification_templates_admin_insert`, `policy_auth_fn_not_wrapped:public.notification_templates.notification_templates_admin_update`, `policy_auth_fn_not_wrapped:public.notification_templates.notification_templates_select`, `rls_no_policies:public.two_factor_sessions`, `rpc_anon_executable:public._two_factor_limpar_sessoes(p_uid uuid, p_manter_atual boolean)`
- **lints** removido (2): `policy_auth_fn_not_wrapped:public.quiz_scores.Users can insert their own scores`, `rpc_anon_executable:public._grant_badge_internal(p_user uuid, p_key text, p_name text, p_icon text, p_description text, p_category text, p_origem text, p_origem_id text)`
- **migrations** adicionado (7): `20261273000000_grant_badge_interno_fechado`, `20261274000000_error_budget_mede_automacao`, `20261275000000_two_factor_exige_sessao_verificada`, `20261280000000_templates_de_notificacao_editaveis`, `20261281000000_leitura_de_ligas_e_rankings_so_logado`, `20261282000000_placar_do_quiz_no_servidor`, `20261283000000_coleta_de_telemetria_de_queries`
- **policies (RLS)** adicionado (3): `public.notification_templates.notification_templates_admin_delete`, `public.notification_templates.notification_templates_admin_insert`, `public.notification_templates.notification_templates_admin_update`
- **policies (RLS)** removido (1): `public.quiz_scores.Users can insert their own scores`
- **policies (RLS)** alterado (3): `public.department_rankings.Everyone can view rankings`, `public.notification_templates.notification_templates_select`, `public.user_leagues.Everyone can view user leagues`
- **tabelas** adicionado (1): `public.two_factor_sessions`
- **tabelas** alterado (1): `public.notification_templates`
- **triggers** adicionado (6): `public.boss_battle_rewards.dois_fatores_guarda_valor`, `public.economy_grants.dois_fatores_guarda_valor`, `public.purchase_approvals.dois_fatores_guarda_valor`, `public.shop_purchases.dois_fatores_guarda_valor`, `public.shop_rewards.dois_fatores_guarda_valor`, `public.user_roles.dois_fatores_guarda_valor`

## 2026-12-13 13:01 UTC

- **edge functions** alterado (8): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `webhook-health-monitor`

## 2026-12-13 11:41 UTC

- **edge functions** alterado (14): `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `webhook-health-monitor`

## 2026-12-13 10:21 UTC

- **functions** adicionado (3): `public._grant_badge_internal(p_user uuid, p_key text, p_name text, p_icon text, p_description text, p_category text, p_origem text, p_origem_id text)`, `public.badge_hook_trail_enrollments()`, `public.badge_hook_user_seasonal_progress()`
- **lints** adicionado (1): `rpc_anon_executable:public._grant_badge_internal(p_user uuid, p_key text, p_name text, p_icon text, p_description text, p_category text, p_origem text, p_origem_id text)`
- **migrations** adicionado (1): `20261271000000_badges_de_trilha_e_temporada`
- **triggers** adicionado (2): `public.trail_enrollments.badge_hook_trail_enrollments`, `public.user_seasonal_progress.badge_hook_user_seasonal_progress`

## 2026-12-13 10:07 UTC

- **edge functions** alterado (8): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `webhook-health-monitor`

## 2026-12-13 09:57 UTC

- **colunas** adicionado (1): `public.celebrations.reward_granted_at`
- **edge functions** alterado (13): `admin-alerts`, `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `send-campaign-push`, `verify-ip`, `webhook-health-monitor`, `webhook-ping`
- **functions** adicionado (1): `public.claim_celebration_reward(p_celebration_id uuid)`
- **functions** alterado (3): `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.onboarding_step_rewards()`
- **indexes** adicionado (1): `public.celebrations_user_tipo_dia_key`
- **migrations** adicionado (1): `20261272000000_celebracao_upsert_e_premio_no_servidor`

## 2026-12-13 06:37 UTC

- **edge functions** alterado (20): `admin-alerts`, `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `send-campaign-push`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`

## 2026-12-13 05:32 UTC

- **edge functions** alterado (1): `webhook-health-monitor`

## 2026-12-13 02:46 UTC

- **functions** alterado (7): `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.has_role(_user_id uuid, _role app_role)`, `public.weekly_challenge_settle(p_challenge_id uuid)`, `public.weekly_challenge_start()`, `public.weekly_challenges_settle_vencidos()`

## 2026-12-13 02:40 UTC

- **colunas** alterado (1): `public.quiz_options.is_correct`
- **cron jobs** adicionado (1): `69:weekly-challenge-settle`
- **functions** adicionado (5): `public.quiz_registrar_resposta(p_question_id uuid, p_option_id uuid, p_time_spent_ms integer)`, `public.registrar_meu_acesso()`, `public.weekly_challenge_settle(p_challenge_id uuid)`, `public.weekly_challenge_start()`, `public.weekly_challenges_settle_vencidos()`
- **functions** alterado (6): `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.attendance_check_in()`, `public.claim_mission_reward(p_progress_id uuid)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.has_role(_user_id uuid, _role app_role)`
- **grants** alterado (2): `public.quiz_answers:authenticated`, `public.quiz_options:authenticated`
- **migrations** adicionado (5): `20261266000000_ultimo_acesso_registrado`, `20261267000000_credito_junto_do_fato_missao_e_ponto`, `20261268000000_quiz_options_sem_gabarito_aberto`, `20261269000000_quiz_resposta_no_servidor`, `20261270000000_duelo_semanal_no_servidor`

## 2026-12-13 02:00 UTC

- **functions** alterado (5): `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.attendance_check_in()`, `public.claim_mission_reward(p_progress_id uuid)`, `public.economy_reward_source(p_kind text, p_source_id text)`

## 2026-12-13 01:57 UTC

- **functions** alterado (1): `public.get_quiz_options_admin(p_question_ids uuid[])`

## 2026-12-13 01:07 UTC

- **functions** alterado (1): `public.log_lucky_wheel_prize_change()`

## 2026-12-13 00:58 UTC

- **functions** removido (1): `public.audit_lucky_wheel_prize()`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.user_avatar_items.Users can view own avatar items`
- **migrations** adicionado (2): `20261264000000_leitura_de_dados_de_usuario_so_autenticado`, `20261265000000_remove_audit_lucky_wheel_prize_orfao`
- **policies (RLS)** adicionado (7): `public.activity_comments.Authenticated users can view comments`, `public.activity_reactions.Authenticated users can view reactions`, `public.announcement_reactions.Authenticated users can view announcement reactions`, `public.quiz_scores.Authenticated users can view scores`, `public.user_avatar_config.Authenticated users can view any avatar config`, `public.user_avatar_items.Authenticated users can view others avatar items for display`, `public.user_avatar_items.Authenticated users can view own avatar items`
- **policies (RLS)** removido (7): `public.activity_comments.Everyone can view comments`, `public.activity_reactions.Everyone can view reactions`, `public.announcement_reactions.Everyone can view reactions`, `public.quiz_scores.Everyone can view scores`, `public.user_avatar_config.Users can view any avatar config`, `public.user_avatar_items.Users can view others avatar items for display`, `public.user_avatar_items.Users can view own avatar items`

## 2026-12-12 22:12 UTC

- **edge functions** alterado (7): `ai-coach`, `ai-course-builder`, `churn-prediction`, `competency-alerts`, `generate-quiz-questions`, `send-campaign-push`, `trail-recommendations`

## 2026-12-12 21:32 UTC

- **functions** alterado (2): `public.is_country_allowed(p_country_code character varying)`, `public.log_geo_access(p_ip_address inet, p_country_code character varying, p_country_name character varying, p_user_id uuid, p_was_allowed boolean, p_reason text, p_user_agent text, p_endpoint text)`

## 2026-12-12 21:15 UTC

- **edge functions** alterado (1): `verify-ip`
- **functions** alterado (3): `public.auto_block_ip(p_ip_address inet, p_reason text, p_block_type text, p_duration_minutes integer)`, `public.is_ip_blocked(p_ip_address inet)`, `public.varrer_brute_force_e_bloquear(p_min_falhas integer, p_janela_minutos integer)`

## 2026-12-12 20:34 UTC

- **functions** alterado (3): `public.is_country_allowed(p_country_code character varying)`, `public.log_geo_access(p_ip_address inet, p_country_code character varying, p_country_name character varying, p_user_id uuid, p_was_allowed boolean, p_reason text, p_user_agent text, p_endpoint text)`, `public.validate_api_key(p_api_key text, p_api_secret text)`
- **lints** removido (3): `rpc_anon_executable:public.is_country_allowed(p_country_code character varying)`, `rpc_anon_executable:public.log_geo_access(p_ip_address inet, p_country_code character varying, p_country_name character varying, p_user_id uuid, p_was_allowed boolean, p_reason text, p_user_agent text, p_endpoint text)`, `rpc_anon_executable:public.validate_api_key(p_api_key text, p_api_secret text)`
- **migrations** adicionado (1): `20261263000000_revoga_anon_em_oraculo_e_log_geo`

## 2026-12-12 19:20 UTC

- **functions** alterado (3): `public.auto_promote_expired_webhook_secrets()`, `public.bulk_rotate_webhook_secrets(p_rotations jsonb, p_grace_hours integer)`, `public.check_webhook_sla_and_alert(p_threshold_pct numeric, p_window_hours integer)`

## 2026-12-12 18:55 UTC

- **constraints** alterado (1): `public.security_alerts.security_alerts_alert_type_check`
- **functions** alterado (6): `public.auto_promote_expired_webhook_secrets()`, `public.bulk_rotate_webhook_secrets(p_rotations jsonb, p_grace_hours integer)`, `public.check_webhook_sla_and_alert(p_threshold_pct numeric, p_window_hours integer)`, `public.is_country_allowed(p_country_code character varying)`, `public.log_geo_access(p_ip_address inet, p_country_code character varying, p_country_name character varying, p_user_id uuid, p_was_allowed boolean, p_reason text, p_user_agent text, p_endpoint text)`, `public.validate_api_key(p_api_key text, p_api_secret text)`
- **migrations** adicionado (1): `20261262000000_webhook_e_dispositivo_no_check_de_alerta`

## 2026-12-12 18:41 UTC

- **functions** alterado (2): `public.rate_limit_registrar(p_ip text, p_user_id uuid, p_endpoint text, p_method text, p_request_count integer, p_window_seconds integer, p_user_agent text)`, `public.rate_limit_regra_efetiva(p_endpoint text)`

## 2026-12-12 15:50 UTC

- **cron jobs** adicionado (1): `68:varredura-brute-force`
- **functions** adicionado (1): `public.varrer_brute_force_e_bloquear(p_min_falhas integer, p_janela_minutos integer)`
- **functions** alterado (2): `public.auto_block_ip(p_ip_address inet, p_reason text, p_block_type text, p_duration_minutes integer)`, `public.is_ip_blocked(p_ip_address inet)`
- **migrations** adicionado (1): `20261261000000_blocklist_aplicada_e_varredura_brute_force`

## 2026-12-12 15:33 UTC

- **functions** adicionado (2): `public.rate_limit_registrar(p_ip text, p_user_id uuid, p_endpoint text, p_method text, p_request_count integer, p_window_seconds integer, p_user_agent text)`, `public.rate_limit_regra_efetiva(p_endpoint text)`
- **migrations** adicionado (1): `20261260000000_produtor_rate_limit_logs_e_regras_efetivas`

## 2026-12-12 14:40 UTC

- **migrations** adicionado (1): `20261259000000_log_ip_access_so_service_role`

## 2026-12-12 14:09 UTC

- **functions** alterado (3): `public.is_ip_blocked(p_ip_address inet)`, `public.is_ip_whitelisted(p_ip_address inet)`, `public.log_ip_access(p_ip_address inet, p_user_id uuid, p_endpoint text, p_was_allowed boolean, p_reason text, p_user_agent text)`

## 2026-12-12 13:57 UTC

- **functions** alterado (1): `public.log_ip_access(p_ip_address inet, p_user_id uuid, p_endpoint text, p_was_allowed boolean, p_reason text, p_user_agent text)`

## 2026-12-12 12:45 UTC

- **functions** alterado (3): `public.has_role(_user_id uuid, _role app_role)`, `public.rbac_set_role_permissions(p_role_id uuid, p_permission_ids uuid[])`, `public.rbac_set_user_roles(p_user_id uuid, p_roles app_role[])`
- **migrations** adicionado (1): `20261211170000_rbac_set_roles_permissoes_atomico`

## 2026-12-12 12:28 UTC

- **migrations** adicionado (3): `20261250000000_two_factor_no_servidor`, `20261255000000_campanha_e_mentoria_no_servidor`, `20261258000000_remove_job_fantasma_update_profile_name_daily`

## 2026-12-12 12:07 UTC

- **functions** alterado (21): `public._base32_decode(p_secret text)`, `public._totp_code(p_secret text, p_counter bigint)`, `public._totp_validate(p_secret text, p_code text, p_window integer)`, `public._two_factor_consume(p_uid uuid, p_code text)`, `public.accept_campaign_goal(p_campaign_id uuid, p_target numeric)`, `public.bulk_enroll_campaign(p_campaign_id uuid)`, `public.decline_campaign_goal(p_campaign_id uuid)`, `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.has_role(_user_id uuid, _role app_role)`, `public.log_campaign_progress(p_campaign_id uuid, p_delta numeric, p_user_id uuid, p_source text, p_reference_id uuid, p_note text)`, `public.mark_mentorship_mission_part(p_pair_id uuid, p_mission_id uuid)`, `public.onboarding_step_rewards()`, `public.recalc_campaign_progress(_campaign_id uuid)`, `public.recalc_campaign_progress_impl(_campaign_id uuid)`, `public.recalc_campaign_teams(_campaign_id uuid)`, `public.two_factor_begin_setup()`, `public.two_factor_confirm_setup(p_code text)`, `public.two_factor_disable(p_code text)`, `public.two_factor_status()`, `public.two_factor_verify(p_code text)`

## 2026-12-12 11:54 UTC

- **colunas** adicionado (4): `public.user_two_factor.failed_attempts`, `public.user_two_factor.last_verified_at`, `public.user_two_factor.locked_until`, `public.user_two_factor.recovery_codes_hashed`
- **functions** adicionado (16): `public._base32_decode(p_secret text)`, `public._totp_code(p_secret text, p_counter bigint)`, `public._totp_validate(p_secret text, p_code text, p_window integer)`, `public._two_factor_consume(p_uid uuid, p_code text)`, `public.accept_campaign_goal(p_campaign_id uuid, p_target numeric)`, `public.bulk_enroll_campaign(p_campaign_id uuid)`, `public.decline_campaign_goal(p_campaign_id uuid)`, `public.log_campaign_progress(p_campaign_id uuid, p_delta numeric, p_user_id uuid, p_source text, p_reference_id uuid, p_note text)`, `public.mark_mentorship_mission_part(p_pair_id uuid, p_mission_id uuid)`, `public.rbac_set_role_permissions(p_role_id uuid, p_permission_ids uuid[])`, `public.rbac_set_user_roles(p_user_id uuid, p_roles app_role[])`, `public.two_factor_begin_setup()`, `public.two_factor_confirm_setup(p_code text)`, `public.two_factor_disable(p_code text)`, `public.two_factor_status()`, `public.two_factor_verify(p_code text)`
- **functions** alterado (9): `public.advance_challenge(p_type text, p_increment integer)`, `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_ip_blocked(p_ip_address inet)`, `public.is_ip_whitelisted(p_ip_address inet)`, `public.log_ip_access(p_ip_address inet, p_user_id uuid, p_endpoint text, p_was_allowed boolean, p_reason text, p_user_agent text)`, `public.recalc_campaign_progress_impl(_campaign_id uuid)`, `public.reset_weekly_challenges()`
- **grants** removido (1): `public.user_two_factor:authenticated`
- **grants** alterado (3): `public.campaign_participants:authenticated`, `public.campaign_progress_events:authenticated`, `public.mentorship_mission_progress:authenticated`
- **lints** removido (9): `policy_auth_fn_not_wrapped:public.campaign_participants.participants_delete_admin`, `policy_auth_fn_not_wrapped:public.campaign_participants.participants_insert_self_or_admin`, `policy_auth_fn_not_wrapped:public.campaign_participants.participants_update_self_or_admin`, `policy_auth_fn_not_wrapped:public.campaign_progress_events.campaign_events_insert_self_or_admin`, `policy_auth_fn_not_wrapped:public.mentorship_mission_progress.Users can insert progress for their pairs`, `policy_auth_fn_not_wrapped:public.mentorship_mission_progress.Users can update their pair progress`, `rpc_anon_executable:public.is_ip_blocked(p_ip_address inet)`, `rpc_anon_executable:public.is_ip_whitelisted(p_ip_address inet)`, `rpc_anon_executable:public.log_ip_access(p_ip_address inet, p_user_id uuid, p_endpoint text, p_was_allowed boolean, p_reason text, p_user_agent text)`
- **migrations** adicionado (1): `20261249000000_revoga_execute_anon_funcoes_de_sessao`
- **policies (RLS)** removido (6): `public.campaign_participants.participants_delete_admin`, `public.campaign_participants.participants_insert_self_or_admin`, `public.campaign_participants.participants_update_self_or_admin`, `public.campaign_progress_events.campaign_events_insert_self_or_admin`, `public.mentorship_mission_progress.Users can insert progress for their pairs`, `public.mentorship_mission_progress.Users can update their pair progress`

## 2026-12-12 02:58 UTC

- **functions** adicionado (3): `public.get_quiz_options_admin(p_question_ids uuid[])`, `public.grade_quiz_answer(p_question_id uuid, p_option_id uuid, p_time_spent_ms integer)`, `public.pode_revisar_reset_senha(p_alvo uuid)`
- **functions** removido (1): `public.grade_quiz_answer(p_question_id uuid, p_option_id uuid)`
- **functions** alterado (15): `public.approve_password_reset(p_request_id uuid, p_notes text)`, `public.check_login_lockout(p_email text)`, `public.get_pending_password_reset_requests()`, `public.get_quiz_lifeline(p_question_id uuid, p_kind text)`, `public.get_sequence_play_set(p_procedure_id uuid)`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_department_manager(_user_id uuid, _department_id uuid)`, `public.log_login_attempt(p_email text, p_ip_address inet, p_user_agent text, p_attempt_type text, p_error_message text)`, `public.quiz_fifty_fifty(p_question_id uuid)`, `public.reject_password_reset(p_request_id uuid, p_notes text)`, `public.request_password_reset(p_user_id uuid)`, `public.request_password_reset_by_email(p_email text)`, `public.reset_login_attempts(p_email text)`, `public.reset_password_with_token(p_token uuid, p_password text)`, `public.update_updated_at_column()`
- **grants** alterado (3): `public.password_reset_requests:authenticated`, `public.quiz_answers:authenticated`, `public.wager_questions:authenticated`
- **lints** removido (6): `policy_auth_fn_not_wrapped:public.password_reset_requests.Managers can update team password reset requests`, `policy_auth_fn_not_wrapped:public.password_reset_requests.Managers can view team password reset requests`, `policy_auth_fn_not_wrapped:public.quiz_answers.Users can insert own answers`, `rpc_anon_executable:public.check_login_lockout(p_email text)`, `rpc_anon_executable:public.log_login_attempt(p_email text, p_ip_address inet, p_user_agent text, p_attempt_type text, p_error_message text)`, `rpc_anon_executable:public.request_password_reset(p_user_id uuid)`
- **migrations** adicionado (1): `20261257000000_segunda_leva_seguranca`
- **policies (RLS)** removido (3): `public.password_reset_requests.Managers can update team password reset requests`, `public.quiz_answers.Users can insert own answers`, `public.sequence_steps.sequence_steps_user_select`
- **policies (RLS)** alterado (1): `public.password_reset_requests.Managers can view team password reset requests`

## 2026-12-12 02:09 UTC

- **constraints** adicionado (1): `public.task_penalties.task_penalties_valores_nao_negativos`
- **functions** adicionado (1): `public.direct_duels_guarda_cliente()`
- **functions** alterado (7): `public.advance_challenge(p_type text, p_increment integer)`, `public.apply_task_penalty(p_user_id uuid, p_task_score_id uuid, p_penalty_type text, p_xp_deducted integer, p_coins_deducted integer, p_reason text, p_applied_by uuid)`, `public.finish_memory_session(p_session_id uuid, p_moves integer, p_matched_pairs integer)`, `public.grant_scratch_card(p_source text, p_source_ref text)`, `public.refresh_weekly_challenges()`, `public.reset_weekly_challenges()`, `public.start_memory_session(p_deck_id uuid)`
- **grants** alterado (10): `public.auction_bids:authenticated`, `public.bingo_cards:authenticated`, `public.bingo_marks:authenticated`, `public.card_set_claims:authenticated`, `public.direct_duels:authenticated`, `public.memory_sessions:authenticated`, `public.prediction_stakes:authenticated`, `public.profiles_public:authenticated`, `public.sequence_attempts:authenticated`, `public.user_cards:authenticated`
- **lints** adicionado (8): `policy_auth_fn_not_wrapped:public.auction_bids.auction_bids_user_select`, `policy_auth_fn_not_wrapped:public.bingo_cards.bingo_cards_user_select`, `policy_auth_fn_not_wrapped:public.bingo_marks.bingo_marks_user_select`, `policy_auth_fn_not_wrapped:public.card_set_claims.card_set_claims_user_select`, `policy_auth_fn_not_wrapped:public.memory_sessions.memory_sessions_user_select`, `policy_auth_fn_not_wrapped:public.prediction_stakes.prediction_stakes_user_select`, `policy_auth_fn_not_wrapped:public.sequence_attempts.sequence_attempts_user_select`, `policy_auth_fn_not_wrapped:public.user_cards.user_cards_user_select`
- **lints** removido (11): `policy_auth_fn_not_wrapped:public.auction_bids.auction_bids_user_own`, `policy_auth_fn_not_wrapped:public.bingo_cards.bingo_cards_user_own`, `policy_auth_fn_not_wrapped:public.bingo_marks.bingo_marks_user_own`, `policy_auth_fn_not_wrapped:public.card_set_claims.card_set_claims_user_own`, `policy_auth_fn_not_wrapped:public.memory_sessions.memory_sessions_user_own`, `policy_auth_fn_not_wrapped:public.prediction_stakes.prediction_stakes_user_own`, `policy_auth_fn_not_wrapped:public.sequence_attempts.sequence_attempts_user_own`, `policy_auth_fn_not_wrapped:public.user_cards.user_cards_user_all`, `rpc_anon_executable:public.advance_challenge(p_type text, p_increment integer)`, `rpc_anon_executable:public.refresh_weekly_challenges()`, `rpc_anon_executable:public.reset_weekly_challenges()`
- **migrations** adicionado (1): `20261256000000_fecha_forjas_criticas_da_economia`
- **policies (RLS)** adicionado (8): `public.auction_bids.auction_bids_user_select`, `public.bingo_cards.bingo_cards_user_select`, `public.bingo_marks.bingo_marks_user_select`, `public.card_set_claims.card_set_claims_user_select`, `public.memory_sessions.memory_sessions_user_select`, `public.prediction_stakes.prediction_stakes_user_select`, `public.sequence_attempts.sequence_attempts_user_select`, `public.user_cards.user_cards_user_select`
- **policies (RLS)** removido (8): `public.auction_bids.auction_bids_user_own`, `public.bingo_cards.bingo_cards_user_own`, `public.bingo_marks.bingo_marks_user_own`, `public.card_set_claims.card_set_claims_user_own`, `public.memory_sessions.memory_sessions_user_own`, `public.prediction_stakes.prediction_stakes_user_own`, `public.sequence_attempts.sequence_attempts_user_own`, `public.user_cards.user_cards_user_all`
- **triggers** adicionado (1): `public.direct_duels.direct_duels_guarda_cliente`

## 2026-12-11 16:47 UTC

- **edge functions** alterado (12): `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `send-campaign-push`, `webhook-health-monitor`

## 2026-12-11 16:27 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`
- **lints** adicionado (1): `policy_auth_fn_not_wrapped:public.session_logs.Users can insert own sessions`
- **migrations** adicionado (2): `20261212080000_session_logs_insert_policy`, `20261248000000_audit_logs_grant_insert`
- **policies (RLS)** adicionado (1): `public.session_logs.Users can insert own sessions`

## 2026-12-11 11:05 UTC

- **edge functions** alterado (18): `admin-alerts`, `ai-coach`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`

## 2026-12-11 02:50 UTC

- **edge functions** alterado (8): `burn-rate-monitor`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `webhook-health-monitor`
- **functions** alterado (1): `public.add_league_weekly_xp(p_user_id uuid, p_xp integer)`
- **grants** alterado (232): `public.achievements:authenticated`, `public.action_plan_items:authenticated`, `public.action_plan_updates:authenticated`, `public.action_plans:authenticated`, `public.activity_comments:authenticated`, `public.activity_reactions:authenticated`, `public.ai_coach_messages:authenticated`, `public.ai_course_jobs:authenticated`, `public.announcement_reactions:authenticated`, `public.announcement_reads:authenticated`, `public.announcements:authenticated`, `public.api_request_logs:authenticated`, `public.attendance_records:authenticated`, `public.attendance_settings:authenticated`, `public.attendance_streaks:authenticated`, `public.auction_admin_events:authenticated`, `public.auction_bids:authenticated`, `public.auctions:authenticated`, `public.audit_logs:authenticated`, `public.avatar_items:authenticated`, `public.bingo_board_tasks:authenticated`, `public.bingo_boards:authenticated`, `public.bingo_cards:authenticated`, `public.bingo_marks:authenticated`, `public.bitrix24_sync_mappings:authenticated`, `public.bitrix24_tokens:authenticated`, `public.bitrix24_webhook_logs:authenticated`, `public.blocked_ips:authenticated`, `public.board_moves:authenticated`, `public.board_player_states:authenticated`, `public.board_tiles:authenticated`, `public.board_trails:authenticated`, `public.boss_battle_damage:authenticated`, `public.boss_battle_rewards:authenticated`, `public.boss_battles:authenticated`, `public.boss_win_rate_goals:authenticated`, `public.campaign_participants:authenticated`, `public.campaign_progress_events:authenticated`, `public.campaign_result_imports:authenticated`, `public.campaign_result_rows:authenticated` … (+192)
- **indexes** adicionado (1): `public.economy_grants_user_xp_semana_idx`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.scratch_cards.scratch_cards_user_insert`
- **migrations** adicionado (2): `20261238000000_privilegios_minimos_authenticated`, `20261242000000_liga_xp_semanal_no_servidor`
- **policies (RLS)** removido (1): `public.scratch_cards.scratch_cards_user_insert`

## 2026-12-11 02:17 UTC

- **functions** alterado (2): `public.achievement_condition_met(p_user_id uuid, p_key text)`, `public.unlock_achievement_secure(p_key text)`

## 2026-12-11 02:08 UTC

- **functions** alterado (21): `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.advance_challenge(p_type text, p_increment integer)`, `public.advance_mission(p_user_id uuid, p_metric_key text, p_increment integer)`, `public.advance_seasonal_challenge(p_challenge_id uuid, p_amount integer)`, `public.claim_onboarding_step_reward(p_step_id text)`, `public.complete_onboarding_step(p_step_id text)`, `public.complete_trail_module(p_module_id uuid, p_score integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.enroll_in_trail(p_trail_id uuid)`, `public.ensure_mission_progress(p_user_id uuid, p_mission_id uuid)`, `public.ensure_onboarding_progress(p_user_id uuid)`, `public.init_onboarding_progress()`, `public.mission_period(p_cadence text)`, `public.onboarding_step_rewards()`, `public.open_mission_progress(p_mission_id uuid)`, `public.refresh_weekly_challenges()`, `public.reset_weekly_challenges()`, `public.skip_onboarding()`, `public.start_trail_module(p_module_id uuid)`, `public.sync_trail_progress(p_trail_id uuid)`

## 2026-12-11 01:48 UTC

- **functions** alterado (7): `public.achievement_condition_met(p_user_id uuid, p_key text)`, `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.lucky_drop_limite_diario()`, `public.lucky_drop_rewards()`, `public.open_lucky_drop(p_request_id uuid)`, `public.unlock_achievement_secure(p_key text)`

## 2026-12-11 01:38 UTC

- **edge functions** alterado (20): `admin-alerts`, `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`
- **functions** adicionado (2): `public.achievement_condition_met(p_user_id uuid, p_key text)`, `public.unlock_achievement_secure(p_key text)`
- **functions** alterado (4): `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.lucky_drop_limite_diario()`, `public.lucky_drop_rewards()`
- **grants** alterado (1): `public.user_achievements:authenticated`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.user_achievements.System can insert achievements`
- **migrations** adicionado (4): `20261243000000_reconcilia_catalogo_perdido`, `20261243010000_conquista_desbloqueada_no_servidor`, `20261246010000_lucky_drop_catalogo_privado`, `20261247000000_conquista_rpc_so_do_proprio_usuario`
- **policies (RLS)** removido (1): `public.user_achievements.System can insert achievements`

## 2026-12-10 23:46 UTC

- **functions** alterado (2): `public.add_league_weekly_xp(p_user_id uuid, p_xp integer)`, `public.has_role(_user_id uuid, _role app_role)`

## 2026-12-10 23:28 UTC

- **colunas** adicionado (10): `public.challenge_templates.coin_reward`, `public.challenge_templates.created_at`, `public.challenge_templates.description`, `public.challenge_templates.difficulty`, `public.challenge_templates.icon`, `public.challenge_templates.id`, `public.challenge_templates.target`, `public.challenge_templates.title`, `public.challenge_templates.type`, `public.challenge_templates.xp_reward`
- **constraints** adicionado (3): `public.challenge_templates.challenge_templates_difficulty`, `public.challenge_templates.challenge_templates_pkey`, `public.challenge_templates.challenge_templates_unique`
- **functions** adicionado (17): `public.advance_challenge(p_type text, p_increment integer)`, `public.advance_mission(p_user_id uuid, p_metric_key text, p_increment integer)`, `public.advance_seasonal_challenge(p_challenge_id uuid, p_amount integer)`, `public.claim_onboarding_step_reward(p_step_id text)`, `public.complete_onboarding_step(p_step_id text)`, `public.complete_trail_module(p_module_id uuid, p_score integer)`, `public.enroll_in_trail(p_trail_id uuid)`, `public.ensure_mission_progress(p_user_id uuid, p_mission_id uuid)`, `public.ensure_onboarding_progress(p_user_id uuid)`, `public.init_onboarding_progress()`, `public.mission_period(p_cadence text)`, `public.open_mission_progress(p_mission_id uuid)`, `public.refresh_weekly_challenges()`, `public.reset_weekly_challenges()`, `public.skip_onboarding()`, `public.start_trail_module(p_module_id uuid)`, `public.sync_trail_progress(p_trail_id uuid)`
- **functions** alterado (8): `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.grant_scratch_card(p_source text, p_source_ref text)`, `public.lucky_drop_limite_diario()`, `public.lucky_drop_rewards()`, `public.onboarding_step_rewards()`, `public.open_lucky_drop(p_request_id uuid)`
- **grants** adicionado (2): `public.challenge_templates:authenticated`, `public.challenge_templates:service_role`
- **grants** alterado (6): `public.module_progress:authenticated`, `public.onboarding_progress:authenticated`, `public.trail_enrollments:authenticated`, `public.user_challenges:authenticated`, `public.user_mission_progress:authenticated`, `public.user_seasonal_progress:authenticated`
- **indexes** adicionado (2): `public.challenge_templates_pkey`, `public.challenge_templates_unique`
- **lints** adicionado (16): `rpc_anon_executable:public.advance_challenge(p_type text, p_increment integer)`, `rpc_anon_executable:public.advance_mission(p_user_id uuid, p_metric_key text, p_increment integer)`, `rpc_anon_executable:public.advance_seasonal_challenge(p_challenge_id uuid, p_amount integer)`, `rpc_anon_executable:public.claim_onboarding_step_reward(p_step_id text)`, `rpc_anon_executable:public.complete_onboarding_step(p_step_id text)`, `rpc_anon_executable:public.complete_trail_module(p_module_id uuid, p_score integer)`, `rpc_anon_executable:public.enroll_in_trail(p_trail_id uuid)`, `rpc_anon_executable:public.ensure_mission_progress(p_user_id uuid, p_mission_id uuid)`, `rpc_anon_executable:public.ensure_onboarding_progress(p_user_id uuid)`, `rpc_anon_executable:public.init_onboarding_progress()`, `rpc_anon_executable:public.open_mission_progress(p_mission_id uuid)`, `rpc_anon_executable:public.refresh_weekly_challenges()`, `rpc_anon_executable:public.reset_weekly_challenges()`, `rpc_anon_executable:public.skip_onboarding()`, `rpc_anon_executable:public.start_trail_module(p_module_id uuid)`, `rpc_anon_executable:public.sync_trail_progress(p_trail_id uuid)`
- **lints** removido (12): `policy_auth_fn_not_wrapped:public.module_progress.Users can insert own progress`, `policy_auth_fn_not_wrapped:public.module_progress.Users can update own progress`, `policy_auth_fn_not_wrapped:public.onboarding_progress.Users can insert own onboarding`, `policy_auth_fn_not_wrapped:public.onboarding_progress.Users can update own onboarding`, `policy_auth_fn_not_wrapped:public.trail_enrollments.Users can enroll themselves`, `policy_auth_fn_not_wrapped:public.trail_enrollments.Users can update own enrollments`, `policy_auth_fn_not_wrapped:public.user_challenges.Users can insert their own challenges`, `policy_auth_fn_not_wrapped:public.user_challenges.Users can update their own challenges`, `policy_auth_fn_not_wrapped:public.user_mission_progress.Users can insert own progress`, `policy_auth_fn_not_wrapped:public.user_mission_progress.Users can update own progress`, `policy_auth_fn_not_wrapped:public.user_seasonal_progress.Users can insert own progress`, `policy_auth_fn_not_wrapped:public.user_seasonal_progress.Users can update own progress`
- **migrations** adicionado (1): `20261245010000_fatos_da_economia_no_servidor`
- **policies (RLS)** adicionado (1): `public.challenge_templates.Users can read challenge templates`
- **policies (RLS)** removido (12): `public.module_progress.Users can insert own progress`, `public.module_progress.Users can update own progress`, `public.onboarding_progress.Users can insert own onboarding`, `public.onboarding_progress.Users can update own onboarding`, `public.trail_enrollments.Users can enroll themselves`, `public.trail_enrollments.Users can update own enrollments`, `public.user_challenges.Users can insert their own challenges`, `public.user_challenges.Users can update their own challenges`, `public.user_mission_progress.Users can insert own progress`, `public.user_mission_progress.Users can update own progress`, `public.user_seasonal_progress.Users can insert own progress`, `public.user_seasonal_progress.Users can update own progress`
- **tabelas** adicionado (1): `public.challenge_templates`

## 2026-12-09 21:07 UTC

- **edge functions** alterado (12): `ai-coach`, `burn-rate-monitor`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `trail-recommendations`, `webhook-dispatcher`, `webhook-health-monitor`

## 2026-12-09 20:36 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`

## 2026-12-09 19:58 UTC

- **edge functions** alterado (13): `ai-coach`, `burn-rate-monitor`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `security-weekly-digest`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`

## 2026-12-09 18:49 UTC

- **edge functions** removido (1): `migrate-helper`
- **edge functions** alterado (14): `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `passkey-auth`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `trail-recommendations`, `webhook-health-monitor`

## 2026-12-09 17:31 UTC

- **edge functions** alterado (1): `trail-recommendations`

## 2026-12-09 17:06 UTC

- **edge functions** alterado (1): `trail-recommendations`

## 2026-12-09 16:55 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`

## 2026-12-09 16:13 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`
- **functions** adicionado (1): `public.settle_duel(p_duel_id uuid)`
- **functions** alterado (3): `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.onboarding_step_rewards()`
- **migrations** adicionado (1): `20261238060000_duelos_encerrados_no_servidor`

## 2026-12-09 15:48 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`

## 2026-12-09 15:42 UTC

- **functions** alterado (6): `public.add_league_weekly_xp(p_user_id uuid, p_xp integer)`, `public.fechar_ciclo_ligas(p_week date)`, `public.has_role(_user_id uuid, _role app_role)`, `public.initialize_avatar_defaults()`, `public.spend_coins(p_user_id uuid, p_amount integer)`, `public.unlock_avatar_item(p_item_id uuid)`

## 2026-12-09 15:24 UTC

- **colunas** adicionado (7): `public.lucky_drop_claims.amount`, `public.lucky_drop_claims.created_at`, `public.lucky_drop_claims.id`, `public.lucky_drop_claims.rarity`, `public.lucky_drop_claims.request_id`, `public.lucky_drop_claims.reward_type`, `public.lucky_drop_claims.user_id`
- **constraints** adicionado (4): `public.lucky_drop_claims.lucky_drop_claims_amount_check`, `public.lucky_drop_claims.lucky_drop_claims_pkey`, `public.lucky_drop_claims.lucky_drop_claims_rarity_check`, `public.lucky_drop_claims.lucky_drop_claims_reward_type_check`
- **cron jobs** adicionado (1): `67:liga-fechamento-semanal`
- **edge functions** alterado (1): `dispatch-critical-alert`
- **functions** adicionado (7): `public.add_league_weekly_xp(p_user_id uuid, p_xp integer)`, `public.fechar_ciclo_ligas(p_week date)`, `public.initialize_avatar_defaults()`, `public.lucky_drop_limite_diario()`, `public.lucky_drop_rewards()`, `public.open_lucky_drop(p_request_id uuid)`, `public.unlock_avatar_item(p_item_id uuid)`
- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.spend_coins(p_user_id uuid, p_amount integer)`
- **grants** adicionado (2): `public.lucky_drop_claims:authenticated`, `public.lucky_drop_claims:service_role`
- **grants** alterado (1): `public.user_avatar_items:authenticated`
- **indexes** adicionado (3): `public.lucky_drop_claims_pkey`, `public.lucky_drop_claims_user_created_idx`, `public.lucky_drop_claims_user_request_id_key`
- **lints** adicionado (1): `policy_auth_fn_not_wrapped:public.lucky_drop_claims.lucky_drop_claims_select_own`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.user_avatar_items.Users can insert own avatar items`
- **migrations** adicionado (4): `20261237060000_lucky_drop_no_servidor`, `20261237070000_fechamento_semanal_de_ligas`, `20261239060000_item_de_avatar_so_pelo_servidor`, `20261241060000_ligas_xp_semanal_no_servidor`
- **policies (RLS)** adicionado (1): `public.lucky_drop_claims.lucky_drop_claims_select_own`
- **policies (RLS)** removido (1): `public.user_avatar_items.Users can insert own avatar items`
- **tabelas** adicionado (1): `public.lucky_drop_claims`

## 2026-12-09 08:31 UTC

- **functions** alterado (1): `public.get_department_rankings(p_department_id uuid, p_period_type text)`

## 2026-12-09 08:25 UTC

- **functions** adicionado (1): `public.get_department_rankings(p_department_id uuid, p_period_type text)`
- **migrations** adicionado (1): `20261236070000_ranking_departamental_por_periodo`

## 2026-12-08 16:46 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`

## 2026-12-08 16:13 UTC

- **edge functions** alterado (1): `dispatch-critical-alert`

## 2026-12-08 15:34 UTC

- **config: auth_config** adicionado (1): `auth_config`
- **config: network_restrictions** adicionado (1): `network_restrictions`
- **config: pooler_config** adicionado (1): `pooler_config`
- **config: postgres_config** adicionado (1): `postgres_config`
- **config: postgrest_config** adicionado (1): `postgrest_config`
- **config: storage_config** adicionado (1): `storage_config`
- **edge functions** adicionado (23): `admin-alerts`, `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `migrate-helper`, `passkey-auth`, `push-device-revoked`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `send-campaign-push`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`
- **functions** alterado (1): `public.purchase_shop_reward(p_reward_id uuid, p_quantity integer, p_request_id uuid)`
- **migrations** adicionado (1): `20261232090000_promocao_esgotada_nao_cobra_cheio`

## 2026-12-08 14:24 UTC

- **functions** alterado (3): `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.give_kudos(p_to_user_id uuid, p_message text, p_badge_id uuid, p_is_public boolean)`

## 2026-12-08 14:09 UTC

- **colunas** adicionado (27): `public.ux_events.created_at`, `public.ux_events.event`, `public.ux_events.id`, `public.ux_events.nav_type`, `public.ux_events.occurred_at`, `public.ux_events.prev_pattern`, `public.ux_events.release`, `public.ux_events.role`, `public.ux_events.route_pattern`, `public.ux_events.viewport`, `public.ux_feedback.ajudou`, `public.ux_feedback.comentario`, `public.ux_feedback.created_at`, `public.ux_feedback.id`, `public.ux_feedback.release`, `public.ux_feedback.route_pattern`, `public.ux_feedback.user_id`, `public.ux_feedback.viewport`, `public.ux_flow_events.created_at`, `public.ux_flow_events.flow`, `public.ux_flow_events.id`, `public.ux_flow_events.occurred_at`, `public.ux_flow_events.phase`, `public.ux_flow_events.session_id`, `public.ux_flow_events.step`, `public.ux_flow_events.user_id`, `public.ux_flow_events.viewport`
- **constraints** adicionado (11): `public.ux_events.ux_events_event_check`, `public.ux_events.ux_events_pkey`, `public.ux_events.ux_events_route_pattern_check`, `public.ux_events.ux_events_viewport_check`, `public.ux_feedback.ux_feedback_comentario_tamanho`, `public.ux_feedback.ux_feedback_pkey`, `public.ux_feedback.ux_feedback_user_id_fkey`, `public.ux_flow_events.ux_flow_events_flow_check`, `public.ux_flow_events.ux_flow_events_phase_check`, `public.ux_flow_events.ux_flow_events_pkey`, `public.ux_flow_events.ux_flow_events_viewport_check`
- **functions** alterado (1): `public.has_role(_user_id uuid, _role app_role)`
- **grants** adicionado (6): `public.ux_events:authenticated`, `public.ux_events:service_role`, `public.ux_feedback:authenticated`, `public.ux_feedback:service_role`, `public.ux_flow_events:authenticated`, `public.ux_flow_events:service_role`
- **indexes** adicionado (9): `public.idx_ux_events_occurred_at`, `public.idx_ux_events_rota`, `public.idx_ux_flow_events_flow_quando`, `public.idx_ux_flow_events_sessao`, `public.ux_events_pkey`, `public.ux_feedback_autor_idx`, `public.ux_feedback_pkey`, `public.ux_feedback_rota_idx`, `public.ux_flow_events_pkey`
- **lints** adicionado (8): `policy_auth_fn_not_wrapped:public.ux_events.Admins leem navegacao`, `policy_auth_fn_not_wrapped:public.ux_events.Admins limpam navegacao`, `policy_auth_fn_not_wrapped:public.ux_feedback.ux_feedback_delete_proprio`, `policy_auth_fn_not_wrapped:public.ux_feedback.ux_feedback_insert_proprio`, `policy_auth_fn_not_wrapped:public.ux_feedback.ux_feedback_select_proprio`, `policy_auth_fn_not_wrapped:public.ux_flow_events.flow_events_delete_proprio_ou_admin`, `policy_auth_fn_not_wrapped:public.ux_flow_events.flow_events_insert_proprio`, `policy_auth_fn_not_wrapped:public.ux_flow_events.flow_events_select_proprio_ou_admin`
- **migrations** adicionado (5): `20261232060000_combo_e_kudos_tudo_no_servidor`, `20261232070000_ux_events_navegacao`, `20261233070000_ux_feedback_tela`, `20261234070000_ux_events_todos_os_eventos`, `20261235070000_ux_flow_events`
- **migrations** removido (1): `20261232060000_resgate_idempotente_da_loja`
- **policies (RLS)** adicionado (9): `public.ux_events.Admins leem navegacao`, `public.ux_events.Admins limpam navegacao`, `public.ux_events.Usuarios logados registram navegacao`, `public.ux_feedback.ux_feedback_delete_proprio`, `public.ux_feedback.ux_feedback_insert_proprio`, `public.ux_feedback.ux_feedback_select_proprio`, `public.ux_flow_events.flow_events_delete_proprio_ou_admin`, `public.ux_flow_events.flow_events_insert_proprio`, `public.ux_flow_events.flow_events_select_proprio_ou_admin`
- **tabelas** adicionado (3): `public.ux_events`, `public.ux_feedback`, `public.ux_flow_events`

## 2026-12-06 21:40 UTC

- **functions** alterado (2): `public.cleanup_old_security_logs(p_days_to_keep integer)`, `public.get_security_stats(p_hours integer)`

## 2026-12-06 16:40 UTC

- **colunas** adicionado (1): `public.profiles.tour_completed`
- **migrations** adicionado (1): `20261232080000_tour_concluido_no_perfil`

## 2026-12-05 00:28 UTC

- **migrations** adicionado (1): `20261232060001_resgate_idempotente_da_loja`

## 2026-12-05 00:27 UTC

- **functions** alterado (1): `public.purchase_shop_reward(p_reward_id uuid, p_quantity integer, p_request_id uuid)`

## 2026-12-04 22:59 UTC

- **functions** alterado (3): `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.give_kudos(p_to_user_id uuid, p_message text, p_badge_id uuid, p_is_public boolean)`

## 2026-12-04 04:38 UTC

- **colunas** adicionado (1): `public.shop_purchases.request_id`
- **functions** adicionado (1): `public.purchase_shop_reward(p_reward_id uuid, p_quantity integer, p_request_id uuid)`
- **functions** removido (1): `public.purchase_shop_reward(p_reward_id uuid, p_quantity integer)`
- **indexes** adicionado (1): `public.shop_purchases_user_request_id_key`
- **migrations** adicionado (1): `20261232060000_resgate_idempotente_da_loja`

## 2026-12-03 21:37 UTC

- **functions** alterado (2): `public.attendance_check_in()`, `public.attendance_check_out()`
- **migrations** adicionado (2): `20261232040000_compra_da_loja_so_pelo_servidor`, `20261232050000_ponto_decidido_no_servidor`
- **migrations** removido (1): `20261232040000_ponto_decidido_no_servidor`

## 2026-12-03 20:27 UTC

- **functions** adicionado (2): `public.attendance_check_in()`, `public.attendance_check_out()`
- **functions** alterado (2): `public.purchase_shop_reward(p_reward_id uuid, p_quantity integer)`, `public.spend_coins(p_user_id uuid, p_amount integer)`
- **grants** alterado (2): `public.attendance_records:authenticated`, `public.attendance_streaks:authenticated`
- **lints** removido (2): `policy_auth_fn_not_wrapped:public.attendance_records.Users can insert own attendance`, `policy_auth_fn_not_wrapped:public.attendance_streaks.Users can manage own streaks`
- **migrations** adicionado (1): `20261232040000_ponto_decidido_no_servidor`
- **policies (RLS)** removido (2): `public.attendance_records.Users can insert own attendance`, `public.attendance_streaks.Users can manage own streaks`

## 2026-12-03 17:57 UTC

- **colunas** adicionado (8): `copilot.plan_status.note`, `copilot.plan_status.plan`, `copilot.plan_status.pr`, `copilot.plan_status.priority`, `copilot.plan_status.stage`, `copilot.plan_status.status`, `copilot.plan_status.title`, `copilot.plan_status.updated_at`
- **constraints** adicionado (1): `copilot.plan_status.plan_status_pkey`
- **functions** adicionado (3): `public.claim_mission_reward(p_progress_id uuid)`, `public.give_kudos(p_to_user_id uuid, p_message text, p_badge_id uuid, p_is_public boolean)`, `public.trail_enrollment_progresso_real()`
- **functions** alterado (1): `public.economy_reward_source(p_kind text, p_source_id text)`
- **grants** alterado (3): `public.shop_promotions:authenticated`, `public.shop_purchases:authenticated`, `public.shop_rewards:authenticated`
- **indexes** adicionado (2): `copilot.plan_status_pkey`, `public.attendance_records_usuario_dia_uniq`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.shop_purchases.Users can create purchases`
- **migrations** adicionado (3): `20261232010000_missao_e_kudos_no_servidor`, `20261232020000_ponto_unico_por_dia`, `20261232030000_progresso_de_trilha_no_servidor`
- **policies (RLS)** removido (1): `public.shop_purchases.Users can create purchases`
- **tabelas** adicionado (1): `copilot.plan_status`
- **tabelas** alterado (1): `public.shop_purchases`
- **triggers** adicionado (1): `public.trail_enrollments.trail_enrollments_progresso_real`

## 2026-12-02 16:33 UTC

- **functions** alterado (1): `public.purchase_shop_reward(p_reward_id uuid, p_quantity integer)`

## 2026-12-02 16:21 UTC

- **functions** alterado (2): `public.purchase_shop_reward(p_reward_id uuid, p_quantity integer)`, `public.spend_coins(p_user_id uuid, p_amount integer)`

## 2026-12-02 15:44 UTC

- **functions** adicionado (1): `public.purchase_shop_reward(p_reward_id uuid, p_quantity integer)`
- **migrations** adicionado (1): `20261232000000_compra_da_loja_atomica`

## 2026-12-02 15:13 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages`
- **realtime** removido (8): `supabase_realtime_messages_publication:realtime.messages_2026_11_28`, `supabase_realtime_messages_publication:realtime.messages_2026_11_29`, `supabase_realtime_messages_publication:realtime.messages_2026_11_30`, `supabase_realtime_messages_publication:realtime.messages_2026_12_01`, `supabase_realtime_messages_publication:realtime.messages_2026_12_02`, `supabase_realtime_messages_publication:realtime.messages_2026_12_03`, `supabase_realtime_messages_publication:realtime.messages_2026_12_04`, `supabase_realtime_messages_publication:realtime.messages_2026_12_05`

## 2026-12-02 13:32 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_12_05`

## 2026-12-01 13:20 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_27`

## 2026-12-01 12:28 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_12_04`

## 2026-11-30 15:14 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_26`

## 2026-11-30 14:16 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_12_03`

## 2026-11-29 20:13 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_25`

## 2026-11-29 18:15 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_12_02`

## 2026-11-28 22:34 UTC

- **colunas** adicionado (7): `public.economy_grants.amount`, `public.economy_grants.created_at`, `public.economy_grants.credit`, `public.economy_grants.id`, `public.economy_grants.kind`, `public.economy_grants.source_id`, `public.economy_grants.user_id`
- **constraints** adicionado (4): `public.economy_grants.economy_grants_amount_check`, `public.economy_grants.economy_grants_credit_check`, `public.economy_grants.economy_grants_pkey`, `public.economy_grants.economy_grants_user_id_kind_source_id_credit_key`
- **constraints** alterado (897): `_internal.dispatch_config.dispatch_config_pkey`, `public.achievements.achievements_key_key`, `public.achievements.achievements_pkey`, `public.action_plan_items.action_plan_items_pkey`, `public.action_plan_items.action_plan_items_plan_id_fkey`, `public.action_plan_items.action_plan_items_priority_check`, `public.action_plan_items.action_plan_items_status_check`, `public.action_plan_updates.action_plan_updates_pkey`, `public.action_plan_updates.action_plan_updates_plan_id_fkey`, `public.action_plan_updates.action_plan_updates_update_type_check`, `public.action_plans.action_plans_department_id_fkey`, `public.action_plans.action_plans_engagement_factor_id_fkey`, `public.action_plans.action_plans_nr1_category_id_fkey`, `public.action_plans.action_plans_opinion_id_fkey`, `public.action_plans.action_plans_pkey`, `public.action_plans.action_plans_related_survey_id_fkey`, `public.action_plans.action_plans_source_check`, `public.action_plans.action_plans_status_check`, `public.activity_comments.activity_comments_pkey`, `public.activity_reactions.activity_reactions_activity_id_user_id_emoji_key`, `public.activity_reactions.activity_reactions_pkey`, `public.ai_coach_messages.ai_coach_messages_pkey`, `public.ai_coach_messages.ai_coach_messages_role_check`, `public.ai_course_jobs.ai_course_jobs_generated_trail_id_fkey`, `public.ai_course_jobs.ai_course_jobs_pkey`, `public.ai_course_jobs.ai_course_jobs_status_check`, `public.ai_course_jobs.ai_course_jobs_user_id_fkey`, `public.announcement_reactions.announcement_reactions_announcement_id_fkey`, `public.announcement_reactions.announcement_reactions_announcement_id_user_id_emoji_key`, `public.announcement_reactions.announcement_reactions_pkey`, `public.announcement_reads.announcement_reads_announcement_id_fkey`, `public.announcement_reads.announcement_reads_announcement_id_user_id_key`, `public.announcement_reads.announcement_reads_pkey`, `public.announcements.announcements_author_id_fkey`, `public.announcements.announcements_category_check`, `public.announcements.announcements_department_id_fkey`, `public.announcements.announcements_pkey`, `public.api_request_logs.api_request_logs_api_key_id_fkey`, `public.api_request_logs.api_request_logs_pkey`, `public.attendance_records.attendance_records_pkey` … (+857)
- **functions** adicionado (7): `public.add_coins(p_user_id uuid, p_kind text, p_source_id text)`, `public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer)`, `public.claim_seasonal_reward(p_challenge_id uuid)`, `public.complete_quest_assignment(p_assignment_id uuid)`, `public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer)`, `public.economy_reward_source(p_kind text, p_source_id text)`, `public.onboarding_step_rewards()`
- **functions** removido (2): `public.add_coins(p_user_id uuid, p_amount integer)`, `public.add_xp(p_user_id uuid, p_amount integer, p_source text)`
- **grants** adicionado (2): `public.economy_grants:authenticated`, `public.economy_grants:service_role`
- **indexes** adicionado (2): `public.economy_grants_pkey`, `public.economy_grants_user_id_kind_source_id_credit_key`
- **indexes** alterado (752): `_internal.dispatch_config_pkey`, `public.achievements_key_key`, `public.achievements_pkey`, `public.action_plan_items_pkey`, `public.action_plan_updates_pkey`, `public.action_plans_pkey`, `public.activity_comments_pkey`, `public.activity_reactions_activity_id_user_id_emoji_key`, `public.activity_reactions_pkey`, `public.ai_coach_messages_pkey`, `public.ai_course_jobs_pkey`, `public.announcement_reactions_announcement_id_user_id_emoji_key`, `public.announcement_reactions_pkey`, `public.announcement_reads_announcement_id_user_id_key`, `public.announcement_reads_pkey`, `public.announcements_pkey`, `public.api_request_logs_pkey`, `public.attendance_records_pkey`, `public.attendance_settings_pkey`, `public.attendance_streaks_pkey`, `public.attendance_streaks_user_id_key`, `public.auction_admin_events_pkey`, `public.auction_bids_auction_id_user_id_key`, `public.auction_bids_dedupe_key_key`, `public.auction_bids_pkey`, `public.auctions_pkey`, `public.audit_logs_pkey`, `public.avatar_items_pkey`, `public.bingo_board_tasks_pkey`, `public.bingo_boards_pkey`, `public.bingo_cards_pkey`, `public.bingo_cards_unique`, `public.bingo_marks_pkey`, `public.bingo_marks_unique_cell`, `public.bitrix24_sync_mappings_entity_type_local_id_bitrix_entity_t_key`, `public.bitrix24_sync_mappings_pkey`, `public.bitrix24_tokens_pkey`, `public.bitrix24_tokens_user_id_key`, `public.bitrix24_webhook_logs_pkey`, `public.blocked_ips_ip_address_key` … (+712)
- **lints** adicionado (1): `policy_auth_fn_not_wrapped:public.economy_grants.economy_grants_select_own`
- **lints** alterado (65): `fk_without_index:public.auction_admin_events.auction_admin_events_actor_id_fkey`, `fk_without_index:public.auction_bids.auction_bids_user_id_fkey`, `fk_without_index:public.auctions.auctions_created_by_fkey`, `fk_without_index:public.auctions.auctions_winner_id_fkey`, `fk_without_index:public.bingo_marks.bingo_marks_user_id_fkey`, `fk_without_index:public.board_moves.board_moves_user_id_fkey`, `fk_without_index:public.board_trails.board_trails_created_by_fkey`, `fk_without_index:public.board_trails.board_trails_department_id_fkey`, `fk_without_index:public.boss_battle_damage.boss_battle_damage_department_id_fkey`, `fk_without_index:public.boss_battle_rewards.boss_battle_rewards_user_id_fkey`, `fk_without_index:public.boss_battles.boss_battles_created_by_fkey`, `fk_without_index:public.boss_win_rate_goals.boss_win_rate_goals_updated_by_fkey`, `fk_without_index:public.campaign_result_imports.campaign_result_imports_created_by_fkey`, `fk_without_index:public.campaign_result_rows.campaign_result_rows_user_id_fkey`, `fk_without_index:public.campaign_team_members.campaign_team_members_user_id_fkey`, `fk_without_index:public.campaign_team_split_batches.campaign_team_split_batches_executed_by_fkey`, `fk_without_index:public.campaign_team_split_batches.campaign_team_split_batches_reverted_by_fkey`, `fk_without_index:public.campaign_team_split_entries.campaign_team_split_entries_team_id_fkey`, `fk_without_index:public.campaign_teams.campaign_teams_created_by_fkey`, `fk_without_index:public.card_trades.card_trades_offered_card_id_fkey`, `fk_without_index:public.card_trades.card_trades_requested_card_id_fkey`, `fk_without_index:public.department_war_contributions.department_war_contributions_department_id_fkey`, `fk_without_index:public.department_war_contributions.department_war_contributions_user_id_fkey`, `fk_without_index:public.department_war_departments.department_war_departments_department_id_fkey`, `fk_without_index:public.department_war_results.department_war_results_department_id_fkey`, `fk_without_index:public.department_wars.department_wars_created_by_fkey`, `fk_without_index:public.engagement_cycles.engagement_cycles_created_by_fkey`, `fk_without_index:public.engagement_cycles.engagement_cycles_department_id_fkey`, `fk_without_index:public.engagement_question_assignments.engagement_question_assignments_question_id_fkey`, `fk_without_index:public.entity_versions.entity_versions_changed_by_fkey`, `fk_without_index:public.goal_templates.goal_templates_created_by_fkey`, `fk_without_index:public.lightning_quiz_answers.lightning_quiz_answers_question_id_fkey`, `fk_without_index:public.lucky_wheel_prize_audit.lucky_wheel_prize_audit_changed_by_fkey`, `fk_without_index:public.lucky_wheel_prizes.lucky_wheel_prizes_achievement_id_fkey`, `fk_without_index:public.lucky_wheel_settings.lucky_wheel_settings_updated_by_fkey`, `fk_without_index:public.lucky_wheel_settings_audit.lucky_wheel_settings_audit_changed_by_fkey`, `fk_without_index:public.lucky_wheel_spins.lucky_wheel_spins_prize_id_fkey`, `fk_without_index:public.lucky_wheel_whatif_snapshots.lucky_wheel_whatif_snapshots_created_by_fkey`, `fk_without_index:public.memory_decks.memory_decks_created_by_fkey`, `fk_without_index:public.memory_decks.memory_decks_department_id_fkey` … (+25)
- **migrations** adicionado (1): `20261230000000_economia_valor_no_servidor`
- **policies (RLS)** adicionado (1): `public.economy_grants.economy_grants_select_own`
- **policies (RLS)** alterado (552): `public.achievements.Admins can manage achievements`, `public.achievements.Everyone can view achievements`, `public.action_plan_items.Manage action plan items`, `public.action_plan_items.View action plan items`, `public.action_plan_updates.Create action plan updates`, `public.action_plan_updates.View action plan updates`, `public.action_plans.Admins delete action plans`, `public.action_plans.Managers create action plans`, `public.action_plans.Owners update action plans`, `public.action_plans.View action plans`, `public.activity_comments.Authenticated users can create comments`, `public.activity_comments.Everyone can view comments`, `public.activity_comments.Users can delete their own comments`, `public.activity_comments.Users can update their own comments`, `public.activity_reactions.Authenticated users can add reactions`, `public.activity_reactions.Everyone can view reactions`, `public.activity_reactions.Users can remove their own reactions`, `public.ai_coach_messages.Users can delete their own messages`, `public.ai_coach_messages.Users can insert their own messages`, `public.ai_coach_messages.Users can view their own messages`, `public.ai_course_jobs.Users create own ai course jobs`, `public.ai_course_jobs.Users update own ai course jobs`, `public.ai_course_jobs.Users view own ai course jobs`, `public.announcement_reactions.Everyone can view reactions`, `public.announcement_reactions.Users can react to announcements`, `public.announcement_reads.Users can mark as read`, `public.announcement_reads.Users can view own reads`, `public.announcements.Admins can delete announcements`, `public.announcements.Authors can manage own announcements`, `public.announcements.Everyone can view published announcements`, `public.announcements.Managers can create announcements`, `public.api_request_logs.Admins can view API logs`, `public.attendance_records.Managers can view team attendance`, `public.attendance_records.Users can insert own attendance`, `public.attendance_records.Users can view own attendance`, `public.attendance_settings.Admins can manage settings`, `public.attendance_settings.Everyone can view settings`, `public.attendance_streaks.Managers can view all streaks`, `public.attendance_streaks.Users can manage own streaks`, `public.attendance_streaks.Users can view own streaks` … (+512)
- **roles** alterado (16): `anon`, `authenticated`, `authenticator`, `dashboard_user`, `pgbouncer`, `postgres`, `service_role`, `supabase_admin`, `supabase_auth_admin`, `supabase_etl_admin`, `supabase_functions_admin`, `supabase_privileged_role`, `supabase_read_only_user`, `supabase_realtime_admin`, `supabase_replication_admin`, `supabase_storage_admin`
- **storage buckets** alterado (2): `course-uploads`, `org-assets`
- **tabelas** adicionado (1): `public.economy_grants`
- **types/enums** alterado (19): `public.app_role`, `public.audit_action`, `public.climate_pillar`, `public.engagement_answer_format`, `public.engagement_cycle_status`, `public.evaluator_type`, `public.feedback_cycle_status`, `public.mission_frequency`, `public.module_content_type`, `public.opinion_category`, `public.opinion_status`, `public.opinion_urgency`, `public.purchase_status`, `public.quest_difficulty`, `public.quest_status`, `public.reward_category`, `public.reward_rarity`, `public.task_completion_status`, `public.trail_status`
- **vault secrets (nomes)** alterado (1): `internal_dispatch_secret`

## 2026-11-28 18:20 UTC

- **config: auth_config** removido (1): `auth_config`
- **config: network_restrictions** removido (1): `network_restrictions`
- **config: pooler_config** removido (1): `pooler_config`
- **config: postgres_config** removido (1): `postgres_config`
- **config: postgrest_config** removido (1): `postgrest_config`
- **config: storage_config** removido (1): `storage_config`
- **edge functions** removido (23): `admin-alerts`, `ai-coach`, `ai-course-builder`, `burn-rate-monitor`, `churn-prediction`, `competency-alerts`, `detect-new-device`, `dispatch-critical-alert`, `error-budget-monitor`, `generate-quiz-questions`, `migrate-helper`, `passkey-auth`, `push-device-revoked`, `push-outbox-dispatcher`, `push-public-key`, `reward-approval-review`, `security-weekly-digest`, `send-campaign-push`, `trail-recommendations`, `verify-ip`, `webhook-dispatcher`, `webhook-health-monitor`, `webhook-ping`

## 2026-11-28 14:00 UTC

- **grants** adicionado (536): `public.achievements:anon`, `public.achievements:authenticated`, `public.achievements:service_role`, `public.action_plan_items:authenticated`, `public.action_plan_items:service_role`, `public.action_plan_updates:authenticated`, `public.action_plan_updates:service_role`, `public.action_plans:authenticated`, `public.action_plans:service_role`, `public.activity_comments:anon`, `public.activity_comments:authenticated`, `public.activity_comments:service_role`, `public.activity_reactions:anon`, `public.activity_reactions:authenticated`, `public.activity_reactions:service_role`, `public.ai_coach_messages:authenticated`, `public.ai_coach_messages:service_role`, `public.ai_course_jobs:authenticated`, `public.ai_course_jobs:service_role`, `public.announcement_reactions:anon`, `public.announcement_reactions:authenticated`, `public.announcement_reactions:service_role`, `public.announcement_reads:authenticated`, `public.announcement_reads:service_role`, `public.announcements:authenticated`, `public.announcements:service_role`, `public.api_request_logs:authenticated`, `public.api_request_logs:service_role`, `public.attendance_records:authenticated`, `public.attendance_records:service_role`, `public.attendance_settings:anon`, `public.attendance_settings:authenticated`, `public.attendance_settings:service_role`, `public.attendance_streaks:authenticated`, `public.attendance_streaks:service_role`, `public.auction_admin_events:authenticated`, `public.auction_admin_events:service_role`, `public.auction_bids:authenticated`, `public.auction_bids:service_role`, `public.auctions:authenticated` … (+496)

## 2026-11-28 12:58 UTC

- Snapshot inicial.

