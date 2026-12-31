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
$function$
