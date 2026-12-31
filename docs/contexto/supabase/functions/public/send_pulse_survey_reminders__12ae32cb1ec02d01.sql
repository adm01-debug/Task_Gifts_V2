CREATE OR REPLACE FUNCTION public.send_pulse_survey_reminders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_rows integer;
BEGIN
  INSERT INTO public.notifications (user_id, type, title, message, data)
  SELECT p.id,
         'survey_reminder',
         CASE WHEN f.fim = v_hoje THEN 'Último dia para responder' ELSE 'Pesquisa esperando você' END,
         'A pesquisa "' || s.title || '" fecha '
           || CASE WHEN f.fim = v_hoje THEN 'hoje' ELSE 'em ' || to_char(f.fim, 'DD/MM') END
           || '. A resposta leva poucos minutos.',
         jsonb_build_object('survey_id', s.id, 'balde', v_hoje, 'pesquisa', 'pulso', 'url', '/surveys')
    FROM public.pulse_surveys s
   CROSS JOIN LATERAL (SELECT (s.ends_at AT TIME ZONE 'America/Sao_Paulo')::date AS fim) f
    JOIN public.profiles p ON p.status = 'confirmed'
   WHERE s.status = 'active'
     AND s.starts_at <= now()
     AND s.ends_at > now()
     AND f.fim <= v_hoje + 2
     AND (s.department_id IS NULL
          OR EXISTS (SELECT 1 FROM public.team_members m
                      WHERE m.user_id = p.id AND m.department_id = s.department_id))
     AND NOT EXISTS (SELECT 1 FROM public.pulse_responses r
                      WHERE r.survey_id = s.id AND r.user_id = p.id)
     AND public.user_wants_in_app_notification(p.id, 'survey_reminder')
     -- Trava pelo dia, e nao pelo texto: renomear a pesquisa nao reenvia.
     AND NOT EXISTS (SELECT 1 FROM public.notifications n
                      WHERE n.user_id = p.id
                        AND n.type = 'survey_reminder'
                        AND n.data ->> 'survey_id' = s.id::text
                        AND n.data ->> 'balde' = v_hoje::text)
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END;
$function$
