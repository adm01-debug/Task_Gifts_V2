-- Volta ao estado anterior a 20261305120000 (E041): o XP de cada mes volta a
-- ser a soma de profiles.xp de quem existia na epoca, as datas voltam a ser
-- DATE(...) e o desempenho por categoria volta a exigir admin.
-- Corpo das funcoes copiado do rascunho da conferencia (volta-rascunho.sql),
-- que devolve o original: SIM. data_local nao tem uso fora desta migration: sai.
\set ON_ERROR_STOP on
BEGIN;
CREATE OR REPLACE FUNCTION public.get_monthly_trends()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result jsonb := '[]'::jsonb;
  month_data jsonb;
  month_start date;
  month_end date;
  i integer;
  month_users integer;
  month_xp integer;
  month_punctual integer;
  month_total integer;
  month_enrollments integer;
  month_completed integer;
  month_active integer;
BEGIN
  PERFORM public._require_admin();
  FOR i IN 0..5 LOOP
    month_start := DATE_TRUNC('month', CURRENT_DATE - (i || ' months')::interval)::date;
    month_end := (month_start + INTERVAL '1 month' - INTERVAL '1 day')::date;
    SELECT COUNT(*) INTO month_users FROM profiles WHERE DATE(created_at) <= month_end;
    SELECT COALESCE(SUM(xp), 0) INTO month_xp FROM profiles WHERE DATE(created_at) <= month_end;
    SELECT COUNT(*) FILTER (WHERE is_punctual = true), COUNT(*)
      INTO month_punctual, month_total
      FROM attendance_records
      WHERE DATE(check_in) >= month_start AND DATE(check_in) <= month_end;
    SELECT COUNT(*) FILTER (WHERE completed_at IS NOT NULL AND DATE(completed_at) <= month_end), COUNT(*)
      INTO month_completed, month_enrollments
      FROM trail_enrollments
      WHERE DATE(started_at) <= month_end;
    -- Adesao: quem aparece em algum registro de ponto do mes / pessoas
    -- cadastradas ate o fim do mes. Sem pessoa, zero.
    SELECT COUNT(DISTINCT ar.user_id) INTO month_active
      FROM attendance_records ar
      JOIN profiles p ON p.id = ar.user_id
      WHERE DATE(ar.check_in) >= month_start AND DATE(ar.check_in) <= month_end
      AND DATE(p.created_at) <= month_end;
    month_data := jsonb_build_object(
      'month', TO_CHAR(month_start, 'Mon'),
      'monthFull', TO_CHAR(month_start, 'YYYY-MM'),
      'totalUsers', month_users,
      'totalXp', month_xp,
      'punctualityRate', CASE WHEN month_total > 0 THEN ROUND((month_punctual::numeric / month_total) * 100, 1) ELSE 0 END,
      'trainingRate', CASE WHEN month_enrollments > 0 THEN ROUND((month_completed::numeric / month_enrollments) * 100, 1) ELSE 0 END,
      'adoption', CASE WHEN month_users > 0 THEN ROUND((month_active::numeric / month_users) * 100, 1) ELSE 0 END
    );
    result := result || month_data;
  END LOOP;
  SELECT jsonb_agg(elem) INTO result
  FROM (SELECT elem FROM jsonb_array_elements(result) AS elem ORDER BY elem->>'monthFull') AS ordered;
  RETURN result;
END;
$function$;
CREATE OR REPLACE FUNCTION public.get_quiz_category_stats()
 RETURNS TABLE(category text, total_answers bigint, correct_answers bigint, accuracy_rate numeric, avg_time_ms numeric, question_count bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public._require_admin();
  RETURN QUERY
  SELECT
    COALESCE(qq.category, 'Sem categoria') as category,
    COUNT(qa.id) as total_answers,
    COUNT(qa.id) FILTER (WHERE qa.is_correct = true) as correct_answers,
    ROUND(
      (COUNT(qa.id) FILTER (WHERE qa.is_correct = true)::NUMERIC / NULLIF(COUNT(qa.id), 0)) * 100, 1
    ) as accuracy_rate,
    ROUND(AVG(qa.time_spent_ms), 0) as avg_time_ms,
    COUNT(DISTINCT qq.id) as question_count
  FROM quiz_questions qq
  LEFT JOIN quiz_answers qa ON qa.question_id = qq.id
  WHERE qq.is_active = true
  GROUP BY qq.category
  ORDER BY total_answers DESC;
END;
$function$;
DROP FUNCTION IF EXISTS data_local(timestamp with time zone);
COMMIT;
