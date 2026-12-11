-- =============================================================================
-- Conquista desbloqueada so pelo servidor
-- -----------------------------------------------------------------------------
-- Item 7 de `docs/pendencias/_ordem.md`. O valor do credito ja vinha do servidor
-- (`economy_credit`), mas o FATO nao: `achievementsService.unlockAchievement`
-- inseria direto em `user_achievements`, e a policy "System can insert
-- achievements" (WITH CHECK auth.uid() = user_id) aceitava qualquer linha do
-- browser. Provado ao vivo: um usuario nao-admin subiu o proprio XP de 1500
-- para 2300 inserindo `user_achievements` de `quiz_master` e chamando
-- `economy_credit`.
--
-- Aqui o fato passa a ser decidido no banco:
--   - `achievement_condition_met` recalcula no servidor a mesma condicao que o
--     app avaliava no cliente (48 chaves: 19 de `achievementsService` + 29 de
--     `behavioralBadges/badges.ts`), lendo as tabelas de origem.
--   - `unlock_achievement_secure` e a unica porta de escrita: usa auth.uid(),
--     recusa conquista sem condicao, insere o fato e credita XP/moedas numa
--     unica transacao, via `add_xp`/`add_coins` (kind 'achiev'), que ja sao
--     idempotentes por `economy_grants`.
--   - INSERT/UPDATE/DELETE/TRUNCATE em `user_achievements` saem de
--     `authenticated`/`anon`; leitura continua igual.
--
-- Idempotente: CREATE OR REPLACE, DROP POLICY IF EXISTS, REVOKE/GRANT.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.achievement_condition_met(p_user_id uuid, p_key text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_base            date := current_date - EXTRACT(DOW FROM current_date)::int;
  v_trails          int;
  v_kudos_dados     int;
  v_kudos_recebidos int;
  v_streak          int;
  v_quests          int;
  v_combo           numeric;
  v_goals_total     int;
  v_goals_ok        int;
  v_pdi             int;
  v_cursos           int;
  v_posts           int;
  v_reacoes         int;
  v_cedo            int;
  v_noite           int;
  v_mentorias       int;
  v_comentarios     int;
  v_ia              int;
  v_one_on_ones     int;
  v_checkins_semanas int;
  v_pulses_semanas  int;
  v_pulses          int;
BEGIN
  IF p_user_id IS NULL OR p_key IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Semanas consecutivas com check-in concluido (semana comeca no domingo,
  -- igual ao calculo do app) e com pulse de humor respondido.
  SELECT COALESCE(MIN(g), 52) INTO v_checkins_semanas
    FROM generate_series(0, 51) AS g
   WHERE NOT EXISTS (
     SELECT 1 FROM public.checkins c
      WHERE c.employee_id = p_user_id
        AND c.completed_at IS NOT NULL
        AND c.completed_at >= (v_base - (g * 7))::timestamptz
        AND c.completed_at <  (v_base - (g * 7) + 7)::timestamptz
   );

  SELECT count(*) INTO v_pulses FROM public.mood_entries m WHERE m.user_id = p_user_id;

  SELECT COALESCE(MIN(g), 52) INTO v_pulses_semanas
    FROM generate_series(0, 51) AS g
   WHERE NOT EXISTS (
     SELECT 1 FROM public.mood_entries m
      WHERE m.user_id = p_user_id
        AND m.created_at >= (v_base - (g * 7))::timestamptz
        AND m.created_at <  (v_base - (g * 7) + 7)::timestamptz
   );

  SELECT count(*) INTO v_trails
    FROM public.trail_enrollments te
   WHERE te.user_id = p_user_id AND te.completed_at IS NOT NULL;

  SELECT count(*) INTO v_kudos_dados
    FROM public.kudos k WHERE k.from_user_id = p_user_id;

  SELECT count(*) INTO v_kudos_recebidos
    FROM public.kudos k WHERE k.to_user_id = p_user_id;

  SELECT GREATEST(COALESCE(pr.streak, 0), COALESCE(pr.best_streak, 0)),
         COALESCE(pr.quests_completed, 0)
    INTO v_streak, v_quests
    FROM public.profiles pr WHERE pr.id = p_user_id;

  SELECT COALESCE(MAX(uc.max_multiplier_reached), 1.0) INTO v_combo
    FROM public.user_combos uc WHERE uc.user_id = p_user_id;

  SELECT count(*), count(*) FILTER (WHERE g.status IN ('completed', 'on_track'))
    INTO v_goals_total, v_goals_ok
    FROM public.goals g WHERE g.user_id = p_user_id;

  SELECT count(*) INTO v_pdi
    FROM public.development_plan_actions a
    JOIN public.development_plans p ON p.id = a.plan_id
   WHERE p.user_id = p_user_id AND a.status = 'completed';

  SELECT count(*) INTO v_cursos
    FROM public.trail_enrollments te
   WHERE te.user_id = p_user_id AND te.completed_at IS NOT NULL;

  SELECT count(*) INTO v_posts
    FROM public.announcements a WHERE a.author_id = p_user_id;

  SELECT count(*) INTO v_reacoes
    FROM public.activity_reactions r WHERE r.user_id = p_user_id;

  -- Hora local de Brasilia: o app olhava a hora do dispositivo, entao antes das
  -- 8h e depois das 22h no fuso do escritorio.
  SELECT count(*) FILTER (WHERE EXTRACT(HOUR FROM ar.check_in AT TIME ZONE 'America/Sao_Paulo') < 8),
         count(*) FILTER (WHERE EXTRACT(HOUR FROM ar.check_in AT TIME ZONE 'America/Sao_Paulo') >= 22)
    INTO v_cedo, v_noite
    FROM public.attendance_records ar WHERE ar.user_id = p_user_id;

  SELECT count(*) INTO v_mentorias
    FROM public.mentorship_pairs mp
   WHERE mp.mentor_id = p_user_id AND mp.status = 'active';

  SELECT count(*) INTO v_comentarios
    FROM public.activity_comments c WHERE c.user_id = p_user_id;

  SELECT count(*) INTO v_ia
    FROM public.ai_coach_messages m WHERE m.user_id = p_user_id AND m.role = 'user';

  SELECT count(*) INTO v_one_on_ones
    FROM public.checkins c
   WHERE c.status = 'completed'
     AND (c.employee_id = p_user_id OR c.manager_id = p_user_id);

  CASE p_key
    -- combo (achievementsService.checkComboAchievements)
    WHEN 'combo_primeira_chama' THEN RETURN v_combo >= 2;
    WHEN 'combo_fogo_azul'      THEN RETURN v_combo >= 3;
    WHEN 'combo_inferno'        THEN RETURN v_combo >= 4;
    -- trilhas (checkTrailAchievements)
    WHEN 'trail_first_complete' THEN RETURN v_trails >= 1;
    WHEN 'trail_5_complete'     THEN RETURN v_trails >= 5;
    WHEN 'trail_10_complete'    THEN RETURN v_trails >= 10;
    -- kudos dados / recebidos
    WHEN 'kudos_first_given'    THEN RETURN v_kudos_dados >= 1;
    WHEN 'kudos_10_given'       THEN RETURN v_kudos_dados >= 10;
    WHEN 'kudos_50_given'       THEN RETURN v_kudos_dados >= 50;
    WHEN 'kudos_first_received' THEN RETURN v_kudos_recebidos >= 1;
    WHEN 'kudos_10_received'    THEN RETURN v_kudos_recebidos >= 10;
    WHEN 'kudos_50_received'    THEN RETURN v_kudos_recebidos >= 50;
    -- sequencia (checkStreakAchievements)
    WHEN 'streak_3_days'        THEN RETURN v_streak >= 3;
    WHEN 'streak_7_days'        THEN RETURN v_streak >= 7;
    WHEN 'streak_30_days'       THEN RETURN v_streak >= 30;
    WHEN 'streak_100_days'      THEN RETURN v_streak >= 100;
    -- missoes (checkQuestAchievements)
    WHEN 'quest_first_complete' THEN RETURN v_quests >= 1;
    WHEN 'quest_10_complete'    THEN RETURN v_quests >= 10;
    WHEN 'quest_50_complete'    THEN RETURN v_quests >= 50;
    -- feedback champion
    WHEN 'feedback_champion_bronze' THEN RETURN v_kudos_dados >= 10;
    WHEN 'feedback_champion_silver' THEN RETURN v_kudos_dados >= 50;
    WHEN 'feedback_champion_gold'   THEN RETURN v_kudos_dados >= 100;
    -- check-in master
    WHEN 'checkin_regular'   THEN RETURN v_checkins_semanas >= 4;
    WHEN 'checkin_dedicated' THEN RETURN v_checkins_semanas >= 12;
    WHEN 'checkin_master'    THEN RETURN v_checkins_semanas >= 52;
    -- pulse responder
    WHEN 'pulse_voice'      THEN RETURN v_pulses >= 20;
    WHEN 'pulse_consistent' THEN RETURN v_pulses_semanas >= 8;
    -- one on one
    WHEN 'one_on_one_starter' THEN RETURN v_one_on_ones >= 5;
    WHEN 'one_on_one_pro'     THEN RETURN v_one_on_ones >= 25;
    WHEN 'one_on_one_master'  THEN RETURN v_one_on_ones >= 100;
    -- metas
    WHEN 'goal_first'        THEN RETURN v_goals_ok >= 1;
    WHEN 'goal_crusher'      THEN RETURN v_goals_ok >= 10;
    WHEN 'goal_perfectionist' THEN RETURN v_goals_total > 0 AND v_goals_ok = v_goals_total;
    -- aprendizagem
    WHEN 'learner_curious'  THEN RETURN v_cursos >= 3;
    WHEN 'learner_dedicated' THEN RETURN v_cursos >= 10;
    WHEN 'learner_master'   THEN RETURN v_cursos >= 25;
    -- PDI
    WHEN 'pdi_starter'     THEN RETURN v_pdi >= 3;
    WHEN 'pdi_dedicated'   THEN RETURN v_pdi >= 10;
    WHEN 'pdi_transformed' THEN RETURN v_pdi >= 25;
    -- social
    WHEN 'social_starter'    THEN RETURN v_posts >= 5;
    WHEN 'social_influencer' THEN RETURN v_posts >= 25 AND v_reacoes >= 100;
    -- jornada
    WHEN 'early_bird' THEN RETURN v_cedo >= 10;
    WHEN 'night_owl'  THEN RETURN v_noite >= 10;
    -- mentoria
    WHEN 'mentor_starter' THEN RETURN v_mentorias >= 3;
    WHEN 'mentor_master'  THEN RETURN v_mentorias >= 20;
    -- colaboracao
    WHEN 'helpful_hand' THEN RETURN v_comentarios >= 20;
    -- coach de IA
    WHEN 'ai_coach_apprentice' THEN RETURN v_ia >= 10;
    WHEN 'ai_coach_enthusiast' THEN RETURN v_ia >= 50;
    ELSE RETURN FALSE;
  END CASE;
END;
$$;

REVOKE ALL ON FUNCTION public.achievement_condition_met(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.achievement_condition_met(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.unlock_achievement_secure(p_key text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user    uuid := auth.uid();
  v_ach     public.achievements%ROWTYPE;
  v_cond    boolean;
  v_ja      boolean;
  v_nova    public.user_achievements%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'sessao expirada';
  END IF;

  SELECT * INTO v_ach FROM public.achievements a WHERE a.key = p_key;

  IF v_ach.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'unknown_achievement');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.user_achievements ua
     WHERE ua.user_id = v_user AND ua.achievement_id = v_ach.id
  ) THEN
    RETURN jsonb_build_object('success', false, 'alreadyUnlocked', true, 'reason', 'already_unlocked');
  END IF;

  v_cond := public.achievement_condition_met(v_user, p_key);

  IF NOT v_cond THEN
    RETURN jsonb_build_object('success', false, 'reason', 'condition_not_met');
  END IF;

  INSERT INTO public.user_achievements (user_id, achievement_id)
  VALUES (v_user, v_ach.id)
  RETURNING * INTO v_nova;

  IF COALESCE(v_ach.xp_reward, 0) > 0 THEN
    PERFORM public.add_xp(v_user, 'achiev', p_key);
  END IF;

  IF COALESCE(v_ach.coin_reward, 0) > 0 THEN
    PERFORM public.add_coins(v_user, 'achiev', p_key);
  END IF;

  INSERT INTO public.notifications (user_id, title, message, type, data)
  VALUES (
    v_user,
    '🏆 Conquista desbloqueada!',
    format('Você desbloqueou "%s"! +%s XP, +%s moedas',
           v_ach.name, COALESCE(v_ach.xp_reward, 0), COALESCE(v_ach.coin_reward, 0)),
    'achievement_unlocked',
    jsonb_build_object('achievementKey', p_key, 'achievementName', v_ach.name)
  );

  RETURN jsonb_build_object(
    'success', true,
    'achievement', to_jsonb(v_ach),
    'unlocked_at', v_nova.unlocked_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.unlock_achievement_secure(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.unlock_achievement_secure(text) TO authenticated;

-- -----------------------------------------------------------------------------
-- Catalogo das 19 conquistas que `achievementsService` ja tentava liberar
-- (combo, trilha, kudos, sequencia, missoes). Tambem nao existiam na tabela.
-- -----------------------------------------------------------------------------
INSERT INTO public.achievements (key, name, description, icon, category, xp_reward, coin_reward, rarity)
VALUES
  ('combo_primeira_chama', 'Combo x2', 'Alcancou combo de XP x2', 'Flame', 'gamification', 50, 25, 'common'),
  ('combo_fogo_azul', 'Combo Fogo Azul', 'Alcancou combo de XP x3', 'Flame', 'gamification', 150, 75, 'rare'),
  ('combo_inferno', 'Combo Inferno', 'Alcancou combo de XP x4', 'Flame', 'gamification', 300, 150, 'epic'),
  ('trail_first_complete', 'Primeira Trilha', 'Concluiu sua primeira trilha', 'Route', 'learning', 100, 50, 'common'),
  ('trail_5_complete', 'Cinco Trilhas', 'Concluiu 5 trilhas', 'Route', 'learning', 250, 125, 'rare'),
  ('trail_10_complete', 'Dez Trilhas', 'Concluiu 10 trilhas', 'Route', 'learning', 500, 250, 'epic'),
  ('kudos_first_given', 'Primeiro Kudos Dado', 'Enviou seu primeiro kudos', 'Heart', 'social', 25, 10, 'common'),
  ('kudos_10_given', 'Kudos Generoso', 'Enviou 10 kudos', 'Heart', 'social', 100, 50, 'rare'),
  ('kudos_50_given', 'Kudos Master', 'Enviou 50 kudos', 'Heart', 'social', 300, 150, 'epic'),
  ('kudos_first_received', 'Primeiro Kudos Recebido', 'Recebeu seu primeiro kudos', 'HeartHandshake', 'social', 25, 10, 'common'),
  ('kudos_10_received', 'Bem Quisto', 'Recebeu 10 kudos', 'HeartHandshake', 'social', 100, 50, 'rare'),
  ('kudos_50_received', 'Muito Quisto', 'Recebeu 50 kudos', 'HeartHandshake', 'social', 300, 150, 'epic'),
  ('streak_3_days', 'Sequencia de 3 Dias', 'Manteve 3 dias seguidos de atividade', 'Zap', 'engagement', 50, 25, 'common'),
  ('streak_7_days', 'Sequencia de 7 Dias', 'Manteve 7 dias seguidos de atividade', 'Zap', 'engagement', 150, 75, 'rare'),
  ('streak_30_days', 'Sequencia de 30 Dias', 'Manteve 30 dias seguidos de atividade', 'Zap', 'engagement', 400, 200, 'epic'),
  ('streak_100_days', 'Sequencia de 100 Dias', 'Manteve 100 dias seguidos de atividade', 'Zap', 'engagement', 1000, 500, 'legendary'),
  ('quest_first_complete', 'Primeira Missao', 'Concluiu sua primeira missao', 'Swords', 'gamification', 50, 25, 'common'),
  ('quest_10_complete', 'Dez Missoes', 'Concluiu 10 missoes', 'Swords', 'gamification', 200, 100, 'rare'),
  ('quest_50_complete', 'Cinquenta Missoes', 'Concluiu 50 missoes', 'Swords', 'gamification', 400, 200, 'epic')
ON CONFLICT (key) DO NOTHING;

-- -----------------------------------------------------------------------------
-- Catalogo: as 29 conquistas de `behavioralBadges/badges.ts` nao existiam na
-- tabela `achievements` (o app guardava so no codigo), entao nenhuma delas
-- podia ser creditada nem listada em "conquistas". O banco passa a ser a fonte.
-- -----------------------------------------------------------------------------
INSERT INTO public.achievements (key, name, description, icon, category, xp_reward, coin_reward, rarity)
VALUES
  ('feedback_champion_bronze', 'Feedback Champion Bronze', 'Deu 10 feedbacks construtivos', 'MessageSquare', 'feedback', 50, 25, 'common'),
  ('feedback_champion_silver', 'Feedback Champion Prata', 'Deu 50 feedbacks construtivos', 'MessageSquare', 'feedback', 150, 75, 'rare'),
  ('feedback_champion_gold', 'Feedback Champion Ouro', 'Deu 100 feedbacks construtivos', 'MessageSquare', 'feedback', 300, 150, 'epic'),
  ('checkin_regular', 'Check-in Regular', 'Completou 4 semanas seguidas de check-ins', 'CalendarCheck', 'engagement', 75, 40, 'common'),
  ('checkin_dedicated', 'Check-in Dedicado', 'Completou 12 semanas seguidas de check-ins', 'CalendarCheck', 'engagement', 200, 100, 'rare'),
  ('checkin_master', 'Mestre do Check-in', 'Completou 52 semanas seguidas de check-ins (1 ano!)', 'CalendarCheck', 'engagement', 1000, 500, 'legendary'),
  ('pulse_voice', 'Voz Ativa', 'Respondeu 20 pulses de sentimento', 'Heart', 'engagement', 50, 25, 'common'),
  ('pulse_consistent', 'Pulso Constante', 'Respondeu pulses por 8 semanas seguidas', 'Activity', 'engagement', 150, 75, 'rare'),
  ('one_on_one_starter', 'Comunicador Iniciante', 'Participou de 5 reunioes 1-on-1', 'Users', 'communication', 50, 25, 'common'),
  ('one_on_one_pro', 'Comunicador Pro', 'Participou de 25 reunioes 1-on-1', 'Users', 'communication', 200, 100, 'rare'),
  ('one_on_one_master', 'Mestre da Comunicacao', 'Participou de 100 reunioes 1-on-1', 'Users', 'communication', 400, 200, 'epic'),
  ('goal_first', 'Primeiro Objetivo', 'Completou seu primeiro objetivo', 'Target', 'performance', 50, 25, 'common'),
  ('goal_crusher', 'Destruidor de Metas', 'Completou 10 objetivos', 'Target', 'performance', 250, 125, 'rare'),
  ('goal_perfectionist', 'Perfeccionista', 'Manteve 100pct dos objetivos em dia por 30 dias', 'Award', 'performance', 500, 250, 'epic'),
  ('learner_curious', 'Curioso', 'Completou 3 cursos', 'BookOpen', 'learning', 75, 40, 'common'),
  ('learner_dedicated', 'Estudante Dedicado', 'Completou 10 cursos', 'GraduationCap', 'learning', 200, 100, 'rare'),
  ('learner_master', 'Mestre do Conhecimento', 'Completou 25 cursos', 'Trophy', 'learning', 500, 250, 'epic'),
  ('pdi_starter', 'Desenvolvedor Iniciante', 'Completou 3 acoes do PDI', 'TrendingUp', 'development', 75, 40, 'common'),
  ('pdi_dedicated', 'Desenvolvedor Dedicado', 'Completou 10 acoes do PDI', 'TrendingUp', 'development', 200, 100, 'rare'),
  ('pdi_transformed', 'Transformacao Pessoal', 'Completou 25 acoes do PDI', 'Sparkles', 'development', 400, 200, 'epic'),
  ('social_starter', 'Social Iniciante', 'Criou 5 posts no feed social', 'Share2', 'social', 50, 25, 'common'),
  ('social_influencer', 'Influenciador', 'Criou 25 posts e deu 100 reacoes', 'Star', 'social', 200, 100, 'rare'),
  ('early_bird', 'Madrugador', 'Fez check-in antes das 8h por 10 dias', 'Sunrise', 'lifestyle', 150, 75, 'rare'),
  ('night_owl', 'Coruja Noturna', 'Atividade apos as 22h por 10 dias', 'Moon', 'lifestyle', 100, 50, 'rare'),
  ('mentor_starter', 'Mentor Iniciante', 'Conduziu 3 sessoes de mentoria', 'Lightbulb', 'mentorship', 200, 100, 'rare'),
  ('mentor_master', 'Mentor Master', 'Conduziu 20 sessoes de mentoria', 'Crown', 'mentorship', 750, 375, 'legendary'),
  ('helpful_hand', 'Mao Amiga', 'Fez 20 comentarios construtivos', 'HandHeart', 'social', 75, 40, 'common'),
  ('ai_coach_apprentice', 'Aprendiz de IA', 'Interagiu 10 vezes com o AI Coach', 'Sparkles', 'learning', 100, 50, 'common'),
  ('ai_coach_enthusiast', 'Entusiasta de IA', 'Interagiu 50 vezes com o AI Coach', 'Sparkles', 'learning', 300, 150, 'rare')
ON CONFLICT (key) DO NOTHING;

-- Escrita em `user_achievements` passa a ser exclusiva da funcao.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.user_achievements FROM authenticated, anon;
GRANT SELECT ON public.user_achievements TO authenticated;

DROP POLICY IF EXISTS "System can insert achievements" ON public.user_achievements;
