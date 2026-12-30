-- E513: horas de treinamento por colaborador deixa de ser conta ficticia.
--
-- Antes: module_progress concluido * 0.25. O 0.25 nao vem de dado nenhum --
-- tratava cada modulo concluido como 15 minutos fixos, ignorando a duracao
-- real cadastrada em trail_modules.duration_minutes. O cartao "Horas
-- Treinamento/Colaborador" e o OKR de 20h eram alimentados por esse numero.
--
-- Agora: soma a duracao cadastrada dos modulos efetivamente concluidos e
-- divide pelo numero de pessoas ativas (quem concluiu ao menos um modulo).
-- Zero conclusao => zero hora, sem inventar valor.
CREATE OR REPLACE FUNCTION public.get_executive_metrics()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result jsonb;
  total_users integer; active_users_today integer; active_users_week integer;
  level_5_plus integer; total_xp_earned integer; total_quests_completed integer;
  total_kudos integer; punctual_checkins integer; total_checkins integer;
  completed_trails integer; total_enrollments integer; avg_training_hours numeric;
  minutos_capacitacao integer; pessoas_em_capacitacao integer;
BEGIN
  PERFORM public._require_admin();
  SELECT COUNT(*) INTO total_users FROM profiles;
  SELECT COUNT(DISTINCT user_id) INTO active_users_today FROM attendance_records WHERE DATE(check_in) = CURRENT_DATE;
  SELECT COUNT(DISTINCT user_id) INTO active_users_week FROM attendance_records WHERE check_in >= DATE_TRUNC('week', CURRENT_DATE);
  SELECT COUNT(*) INTO level_5_plus FROM profiles WHERE level >= 5;
  SELECT COALESCE(SUM(xp), 0) INTO total_xp_earned FROM profiles;
  SELECT COALESCE(SUM(quests_completed), 0) INTO total_quests_completed FROM profiles;
  SELECT COUNT(*) INTO total_kudos FROM kudos;
  SELECT COUNT(*) FILTER (WHERE is_punctual = true), COUNT(*) INTO punctual_checkins, total_checkins FROM attendance_records WHERE check_in >= DATE_TRUNC('month', CURRENT_DATE);
  SELECT COUNT(*) FILTER (WHERE completed_at IS NOT NULL), COUNT(*) INTO completed_trails, total_enrollments FROM trail_enrollments;
  SELECT
    COALESCE(SUM(COALESCE(tm.duration_minutes, 0)), 0),
    COUNT(DISTINCT mp.user_id)
  INTO minutos_capacitacao, pessoas_em_capacitacao
  FROM module_progress mp
  JOIN trail_modules tm ON tm.id = mp.module_id
  WHERE mp.completed_at IS NOT NULL;
  avg_training_hours := CASE
    WHEN pessoas_em_capacitacao > 0 THEN ROUND((minutos_capacitacao::numeric / 60) / pessoas_em_capacitacao, 1)
    ELSE 0
  END;
  result := jsonb_build_object(
    'totalUsers', total_users, 'activeUsersToday', active_users_today, 'activeUsersWeek', active_users_week,
    'level5Plus', level_5_plus, 'totalXpEarned', total_xp_earned, 'totalQuestsCompleted', total_quests_completed,
    'totalKudos', total_kudos, 'punctualCheckins', punctual_checkins, 'totalCheckins', total_checkins,
    'completedTrails', completed_trails, 'totalEnrollments', total_enrollments, 'avgTrainingHours', avg_training_hours,
    'dau', CASE WHEN total_users > 0 THEN ROUND((active_users_today::numeric / total_users) * 100, 1) ELSE 0 END,
    'wau', CASE WHEN total_users > 0 THEN ROUND((active_users_week::numeric / total_users) * 100, 1) ELSE 0 END,
    'punctualityRate', CASE WHEN total_checkins > 0 THEN ROUND((punctual_checkins::numeric / total_checkins) * 100, 1) ELSE 0 END,
    'trainingCompletionRate', CASE WHEN total_enrollments > 0 THEN ROUND((completed_trails::numeric / total_enrollments) * 100, 1) ELSE 0 END,
    'level5PlusRate', CASE WHEN total_users > 0 THEN ROUND((level_5_plus::numeric / total_users) * 100, 1) ELSE 0 END
  );
  RETURN result;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_executive_metrics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_executive_metrics() TO authenticated, service_role;
