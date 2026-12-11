CREATE OR REPLACE FUNCTION public.achievement_condition_met(p_user_id uuid, p_key text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
