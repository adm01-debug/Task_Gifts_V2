-- E041 (OBS-E01-01): o XP mensal do relatorio executivo passa a ser o XP
-- GANHO no mes e as datas passam a ser de Brasilia.
--
-- Antes: totalXp de cada mes era SUM(profiles.xp) de quem existia na epoca --
-- o saldo de HOJE aplicado a todo mes, ou seja a serie se reescrevia sozinha a
-- cada XP ganho. E o corte de mes/dia era em UTC: ponto das 22h de Brasilia
-- caia no dia seguinte e, na virada do mes, no mes seguinte.
--
-- Agora: totalXp = soma de economy_grants.amount com credit='xp' criados no
-- mes (a tabela de eventos da economia, uma linha por credito). Mes sem
-- lancamento => 0, mesmo que as pessoas tenham XP no perfil.
--
-- Nada mais muda aqui: adesao, horas e score foram corrigidos em #1258/#1259 e
-- no relatorio da E513.

-- Dia de calendario de Brasilia de um timestamptz. Usado pelas metricas do
-- relatorio executivo para que ponto das 22h conte no dia certo.
CREATE OR REPLACE FUNCTION public.data_local(p_quando timestamptz)
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT (p_quando AT TIME ZONE 'America/Sao_Paulo')::date;
$function$;

-- data_local so serve a usuario logado: sem anon e sem PUBLIC (o Supabase
-- concede EXECUTE a anon por ALTER DEFAULT PRIVILEGES, e so REVOKE de PUBLIC
-- nao tira). authenticated continua podendo executar.
REVOKE EXECUTE ON FUNCTION public.data_local(timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.data_local(timestamptz) TO authenticated, service_role;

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
  v_hoje date;
BEGIN
  PERFORM public._require_admin();
  FOR i IN 0..5 LOOP
    -- "Hoje" no fuso de Brasilia: um ponto as 22h de 31/12 e do dia 31, nao do
    -- dia 1 do mes seguinte (UTC).
    v_hoje := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
    month_start := (date_trunc('month', v_hoje) - (i || ' months')::interval)::date;
    month_end := (month_start + INTERVAL '1 month' - INTERVAL '1 day')::date;
    SELECT COUNT(*) INTO month_users FROM profiles WHERE data_local(created_at) <= month_end;
    -- XP do mes e o que a pessoa GANHOU no mes (economy_grants), nao o saldo
    -- atual de todo mundo que existia na epoca -- que cresce para tras e fazia
    -- todo mes antigo mostrar o XP de hoje.
    SELECT COALESCE(SUM(amount), 0) INTO month_xp
      FROM economy_grants
     WHERE credit = 'xp'
       AND data_local(created_at) >= month_start
       AND data_local(created_at) <= month_end;
    SELECT COUNT(*) FILTER (WHERE is_punctual = true), COUNT(*)
      INTO month_punctual, month_total
      FROM attendance_records
      WHERE data_local(check_in) >= month_start AND data_local(check_in) <= month_end;
    SELECT COUNT(*) FILTER (WHERE completed_at IS NOT NULL AND data_local(completed_at) <= month_end), COUNT(*)
      INTO month_completed, month_enrollments
      FROM trail_enrollments
      WHERE data_local(started_at) <= month_end;
    -- Adesao: quem aparece em algum registro de ponto do mes / pessoas
    -- cadastradas ate o fim do mes. Sem pessoa, zero.
    SELECT COUNT(DISTINCT ar.user_id) INTO month_active
      FROM attendance_records ar
      JOIN profiles p ON p.id = ar.user_id
      WHERE data_local(ar.check_in) >= month_start AND data_local(ar.check_in) <= month_end
      AND data_local(p.created_at) <= month_end;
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


-- E041 (OBS-E01-04): /quiz/admin e rota de gestor, mas a funcao de desempenho
-- por categoria exigia admin e o gestor via a tela vazia. O gestor passa a
-- enxergar; quem nao e gestor nem admin continua recusado (42501).
CREATE OR REPLACE FUNCTION public.get_quiz_category_stats()
 RETURNS TABLE(category text, total_answers bigint, correct_answers bigint, accuracy_rate numeric, avg_time_ms numeric, question_count bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public._require_manager_or_admin();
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

REVOKE EXECUTE ON FUNCTION public.get_quiz_category_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_quiz_category_stats() TO authenticated, service_role;
