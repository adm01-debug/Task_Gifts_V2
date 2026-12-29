-- A 20261229150000 escreveu send_checkin_reminders apontando para
-- public.attendances (check_in_at), que nao existe neste banco. A tabela real
-- e public.attendance_records (check_in). O cron rodava todo dia util e
-- falhava sempre com 42P01; o aviso nunca saia.
CREATE OR REPLACE FUNCTION public.send_checkin_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_rows integer;
BEGIN
  WITH pendentes AS (
    SELECT p.id AS user_id
      FROM public.profiles p
     WHERE p.status = 'confirmed'
       AND public.user_wants_in_app_notification(p.id, 'checkin_reminder')
       AND NOT EXISTS (
             SELECT 1
               FROM public.attendance_records a
              WHERE a.user_id = p.id
                AND (a.check_in AT TIME ZONE 'America/Sao_Paulo')::date
                    = (now() AT TIME ZONE 'America/Sao_Paulo')::date
           )
       AND NOT EXISTS (
             SELECT 1
               FROM public.notifications n
              WHERE n.user_id = p.id
                AND n.type = 'checkin_reminder'
                AND (n.created_at AT TIME ZONE 'America/Sao_Paulo')::date
                    = (now() AT TIME ZONE 'America/Sao_Paulo')::date
           )
  )
  INSERT INTO public.notifications (user_id, type, title, message, data)
  SELECT d.user_id,
         'checkin_reminder',
         'Registre seu ponto',
         'Voce ainda nao registrou o ponto hoje. O registro leva alguns segundos e mantem seu historico em dia.',
         jsonb_build_object('url', '/ponto')
    FROM pendentes d;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END $fn$;

COMMENT ON FUNCTION public.send_checkin_reminders() IS
  'Avisa quem ainda nao registrou o ponto no dia (tabela attendance_records). Idempotente por usuario e dia.';
