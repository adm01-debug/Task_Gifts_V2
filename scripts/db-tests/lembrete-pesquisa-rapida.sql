-- Lembrete da pesquisa rapida: quem recebe, quem nao recebe e a trava do dia.
\set ON_ERROR_STOP on
INSERT INTO profiles VALUES
  ('00000000-0000-0000-0000-000000000001','confirmed'), -- pendente
  ('00000000-0000-0000-0000-000000000002','confirmed'), -- ja respondeu
  ('00000000-0000-0000-0000-000000000003','confirmed'), -- desligou o aviso
  ('00000000-0000-0000-0000-000000000004','pending'),   -- sem acesso confirmado
  ('00000000-0000-0000-0000-000000000005','confirmed'); -- do departamento D
INSERT INTO team_members VALUES
  ('00000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-0000000000d1');
INSERT INTO notification_preferences (user_id, type_preferences) VALUES
  ('00000000-0000-0000-0000-000000000003','{"survey_reminder":{"in_app":false}}');

-- Fim do dia em Brasilia, daqui a n dias.
CREATE FUNCTION pg_temp.fim(n int) RETURNS timestamptz LANGUAGE sql AS $f$
  SELECT (((now() AT TIME ZONE 'America/Sao_Paulo')::date + n) + time '23:59:59') AT TIME ZONE 'America/Sao_Paulo' $f$;
INSERT INTO pulse_surveys (id,title,is_anonymous,department_id,starts_at,ends_at,status) VALUES
  ('00000000-0000-0000-0000-0000000000a1','Hoje',      true, NULL, now()-interval '1 day', pg_temp.fim(0),'active'),
  ('00000000-0000-0000-0000-0000000000a2','Longe',     true, NULL, now()-interval '1 day', pg_temp.fim(3),'active'),
  ('00000000-0000-0000-0000-0000000000a3','Rascunho',  true, NULL, now()-interval '1 day', pg_temp.fim(1),'draft'),
  ('00000000-0000-0000-0000-0000000000a4','Vencida',   true, NULL, now()-interval '9 day', now()-interval '1 minute','active'),
  ('00000000-0000-0000-0000-0000000000a5','Futura',    true, NULL, now()+interval '1 minute', pg_temp.fim(1),'active'),
  ('00000000-0000-0000-0000-0000000000a6','Do time',   false,'00000000-0000-0000-0000-0000000000d1', now()-interval '1 day', pg_temp.fim(2),'active');
INSERT INTO pulse_responses VALUES ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000002');

DO $$
DECLARE v int; v_msg text;
BEGIN
  v := send_pulse_survey_reminders();
  -- 'Hoje' para 1 e 5; 'Do time' so para 5.
  ASSERT v = 3, 'esperava 3 avisos, vieram ' || v;
  ASSERT (SELECT count(*) FROM notifications WHERE user_id = '00000000-0000-0000-0000-000000000001') = 1, 'pendente recebe 1';
  ASSERT (SELECT count(*) FROM notifications WHERE user_id = '00000000-0000-0000-0000-000000000005') = 2, 'membro do departamento recebe as 2';
  ASSERT NOT EXISTS (SELECT 1 FROM notifications WHERE right(user_id::text,1) IN ('2','3','4')), 'quem respondeu, desligou ou nao confirmou fica de fora';
  ASSERT NOT EXISTS (SELECT 1 FROM notifications WHERE right(data->>'survey_id',1) IN ('2','3','4','5')), 'longe, rascunho, vencida e futura ficam de fora';
  RAISE NOTICE 'ok 1: destinatarios e janela';

  SELECT message INTO v_msg FROM notifications WHERE user_id = '00000000-0000-0000-0000-000000000001';
  ASSERT v_msg = 'A pesquisa "Hoje" fecha hoje. A resposta leva poucos minutos.', v_msg;
  ASSERT (SELECT bool_and(data->>'url' = '/surveys' AND type = 'survey_reminder') FROM notifications), 'destino e tipo';
  ASSERT NOT EXISTS (SELECT 1 FROM notifications WHERE message ILIKE '%anônim%'), 'nao promete anonimato';
  RAISE NOTICE 'ok 2: texto e destino';

  UPDATE pulse_surveys SET title = 'Renomeada' WHERE title = 'Hoje';
  ASSERT send_pulse_survey_reminders() = 0, 'segunda rodada do dia nao repete';
  UPDATE notifications SET data = data || '{"balde":"2000-01-01"}';
  ASSERT send_pulse_survey_reminders() = 3, 'no dia seguinte avisa de novo';
  RAISE NOTICE 'ok 3: um por dia';

  ASSERT NOT has_function_privilege('anon','public.send_pulse_survey_reminders()','execute')
     AND NOT has_function_privilege('authenticated','public.send_pulse_survey_reminders()','execute')
     AND has_function_privilege('service_role','public.send_pulse_survey_reminders()','execute'), 'so o servidor dispara';
  ASSERT (SELECT count(*) FROM cron.job WHERE jobname='pulse-survey-reminders') = 1, 'job agendado';
  RAISE NOTICE 'ok 4: permissao e agenda';
END $$;

\ir ../../supabase/migrations/20261304092000_lembrete_da_pesquisa_rapida.sql
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM cron.job) = 1, 'reaplicar nao duplica o job';
  RAISE NOTICE 'ok 5: reaplicavel'; END $$;
\ir ../../supabase/rollbacks/20261304092000_lembrete_da_pesquisa_rapida.down.sql
DO $$ BEGIN
  ASSERT to_regprocedure('public.send_pulse_survey_reminders()') IS NULL AND NOT EXISTS (SELECT 1 FROM cron.job), 'desfazer limpa';
  RAISE NOTICE 'ok 6: desfazer'; END $$;
\echo TODOS OS CASOS PASSARAM
