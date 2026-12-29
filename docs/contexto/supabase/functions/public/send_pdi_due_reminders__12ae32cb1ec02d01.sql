CREATE OR REPLACE FUNCTION public.send_pdi_due_reminders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_rows integer;
BEGIN
  WITH vencidas AS (
    SELECT dp.user_id,
           dpa.id          AS action_id,
           dpa.title       AS action_title,
           dpa.due_date,
           dp.title        AS plan_title
      FROM public.development_plan_actions dpa
      JOIN public.development_plans dp ON dp.id = dpa.plan_id
     WHERE dpa.status IN ('pending', 'in_progress')
       AND dpa.due_date IS NOT NULL
       AND dpa.due_date::date <= (now() AT TIME ZONE 'America/Sao_Paulo')::date + 7
       AND public.user_wants_in_app_notification(dp.user_id, 'pdi_action_due')
       AND NOT EXISTS (
             SELECT 1
               FROM public.notifications n
              WHERE n.user_id = dp.user_id
                AND n.type = 'pdi_action_due'
                AND n.data ->> 'action_id' = dpa.id::text
           )
  )
  INSERT INTO public.notifications (user_id, type, title, message, data)
  SELECT v.user_id,
         'pdi_action_due',
         CASE WHEN v.due_date::date < (now() AT TIME ZONE 'America/Sao_Paulo')::date
              THEN 'Acao do seu PDI esta vencida'
              ELSE 'Acao do seu PDI vence em breve' END,
         'A acao "' || v.action_title || '" do plano "' || v.plan_title
           || '" vence em ' || to_char(v.due_date, 'DD/MM/YYYY') || '.',
         jsonb_build_object('action_id', v.action_id, 'planejamento', 'pdi')
    FROM vencidas v
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END;
$function$
