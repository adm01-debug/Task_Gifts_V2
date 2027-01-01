-- O aviso de pesquisa de clima leva a tela da pesquisa.
--
-- O gatilho notifications_enfileira_push() usa data->>'url' como destino do push, e
-- sem ele cai em '/'. Este job nunca gravou a url: quem tocava no aviso do celular
-- ia para a tela inicial. Mudam no corpo da 20261229150000 so a chave 'url' e os
-- acentos da mensagem.
CREATE OR REPLACE FUNCTION public.send_climate_survey_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_rows integer;
BEGIN
  WITH elegiveis AS (
    SELECT s.id    AS survey_id,
           s.title AS survey_title,
           s.ends_at,
           s.is_anonymous,
           p.id    AS user_id,
           CASE WHEN s.reminder_frequency = 'weekly'
                THEN date_trunc('week', now())::date
                ELSE current_date
           END     AS balde
      FROM public.climate_surveys s
      JOIN public.profiles p
        ON p.status = 'confirmed'
     WHERE s.status = 'active'
       AND s.send_reminders
       AND public.user_wants_in_app_notification(p.id, 'survey_reminder')
       AND (s.starts_at IS NULL OR s.starts_at <= now())
       AND s.ends_at IS NOT NULL
       AND s.ends_at > now()
       AND (s.ends_at AT TIME ZONE 'America/Sao_Paulo')::date
           <= ((now() AT TIME ZONE 'America/Sao_Paulo')::date + 7)
       AND NOT EXISTS (
             SELECT 1
               FROM public.climate_survey_responses r
              WHERE r.survey_id = s.id
                AND r.user_id = p.id
           )
       -- trava de idempotencia: o mesmo lembrete, no mesmo dia, ja foi enviado
       AND NOT EXISTS (
             SELECT 1
               FROM public.notifications n
              WHERE n.user_id = p.id
                AND n.type = 'survey_reminder'
                AND n.data ->> 'survey_id' = s.id::text
                AND (n.created_at AT TIME ZONE 'America/Sao_Paulo')::date
                    = (now() AT TIME ZONE 'America/Sao_Paulo')::date
           )
  )
  INSERT INTO public.notifications (user_id, type, title, message, data)
  SELECT e.user_id,
         'survey_reminder',
         'Pesquisa de clima aberta',
         'A pesquisa "' || e.survey_title || '" fica aberta até '
           || to_char(e.ends_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM')
                    || ' (horário de Brasília). A resposta leva poucos minutos'
                    || CASE WHEN e.is_anonymous THEN ' e é anônima.' ELSE '.' END,
         jsonb_build_object('survey_id', e.survey_id, 'balde', e.balde,
                            'pesquisa', 'clima', 'url', '/clima')
    FROM elegiveis e
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END;
$fn$;

-- CREATE OR REPLACE mantem os grants; repetidos para banco reconstruido.
REVOKE ALL ON FUNCTION public.send_climate_survey_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_climate_survey_reminders() TO service_role;
