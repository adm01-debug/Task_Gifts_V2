CREATE OR REPLACE FUNCTION public.send_checkin_reminders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
               FROM public.attendances a
              WHERE a.user_id = p.id
                AND (a.check_in_at AT TIME ZONE 'America/Sao_Paulo')::date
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
    FROM pendentes d
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END;
$function$
