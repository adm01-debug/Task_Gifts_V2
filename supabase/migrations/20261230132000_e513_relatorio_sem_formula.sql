-- E513: relatorio deixa de misturar unidades e de somar adesao inventada.
--
-- Dois defeitos no relatorio executivo:
--
-- 1. get_department_metrics() calculava o score do grafico como
--        (nivel medio * 10) + (pontualidade * 50) + (missoes medias * 2)
--    misturando tres unidades diferentes numa soma que nao significa nada,
--    e o mesmo LEFT JOIN de attendance_records inflava a media de nivel e de
--    missoes (uma linha por registro de ponto, nao por pessoa).
--    Ja existia correcao na tela (ExecutiveDashboard usa d.score do banco);
--    o banco continuava entregando a soma inventada.
--
-- 2. get_monthly_trends() calculava adesao como
--        LEAST(100, (usuarios do mes / GREATEST(usuarios do mes, 1)) * 100 + i * 5)
--    A divisao e sempre 1 => 100%, e o "+ i * 5" somava de 0 a 25 pontos
--    conforme a posicao do mes na lista. Era numero inventado com cara de
--    serie historica.
--
-- Correcao:
--   * score = percentual (0 a 100) das pessoas do quadro que tiveram ponto na
--     semana, que e a mesma unidade do eixo do grafico (0 a 100) e do OKR de
--     adesao;
--   * nivel medio, missoes e pontualidade passam a ser calculados por pessoa
--     (subconsulta), sem multiplicar linha por registro de ponto;
--   * adesao do mes = pessoas ativas na semana daquele mes / total de pessoas
--     cadastradas ate o fim do mes.
-- Nenhum numero e inventado: sem dado, zero.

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
$function$;

REVOKE EXECUTE ON FUNCTION public.get_department_metrics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_department_metrics() TO authenticated, service_role;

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

REVOKE EXECUTE ON FUNCTION public.get_monthly_trends() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_monthly_trends() TO authenticated, service_role;
