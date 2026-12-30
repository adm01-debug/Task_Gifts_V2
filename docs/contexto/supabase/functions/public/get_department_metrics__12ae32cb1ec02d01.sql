CREATE OR REPLACE FUNCTION public.get_department_metrics()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total_pessoas integer;
  v_result jsonb := '[]'::jsonb;
BEGIN
  PERFORM public._require_admin();
  -- Base do percentual: as pessoas do proprio quadro de departamentos. Usar
  -- todas as profiles faria o departamento medir contra gente de fora dele.
  SELECT COUNT(DISTINCT tm.user_id) INTO v_total_pessoas FROM team_members tm;
  SELECT COALESCE(jsonb_agg(dept_data), '[]'::jsonb) INTO v_result
  FROM (
    SELECT jsonb_build_object(
      'id', d.id,
      'name', d.name,
      'color', d.color,
      'employeeCount', (SELECT COUNT(*) FROM team_members tm WHERE tm.department_id = d.id),
      'totalXp', COALESCE((
        SELECT SUM(p.xp) FROM team_members tm JOIN profiles p ON p.id = tm.user_id WHERE tm.department_id = d.id
      ), 0),
      'avgLevel', (
        SELECT COALESCE(ROUND(AVG(p.level), 1), 0) FROM profiles p
        WHERE p.id IN (SELECT tm.user_id FROM team_members tm WHERE tm.department_id = d.id)
      ),
      'punctualityRate', (
        SELECT COALESCE(ROUND(
          (COUNT(*) FILTER (WHERE ar.is_punctual = true)::numeric / NULLIF(COUNT(*), 0)) * 100, 1
        ), 0)
        FROM attendance_records ar
        WHERE ar.user_id IN (SELECT tm.user_id FROM team_members tm WHERE tm.department_id = d.id)
        AND ar.check_in >= DATE_TRUNC('month', CURRENT_DATE)
      ),
      'questsCompleted', COALESCE((
        SELECT SUM(p.quests_completed) FROM profiles p
        WHERE p.id IN (SELECT tm.user_id FROM team_members tm WHERE tm.department_id = d.id)
      ), 0),
      -- Score de 0 a 100: adesao da semana entre as pessoas do departamento.
      'score', (
        SELECT COALESCE(ROUND(
          (COUNT(DISTINCT ar.user_id)::numeric / NULLIF(v_total_pessoas, 0)) * 100, 0
        ), 0)
        FROM attendance_records ar
        WHERE ar.user_id IN (SELECT tm.user_id FROM team_members tm WHERE tm.department_id = d.id)
        AND ar.check_in >= DATE_TRUNC('week', CURRENT_DATE)
      )
    ) as dept_data
    FROM departments d
    ORDER BY d.name
  ) AS departments;
  RETURN v_result;
END;
$function$
