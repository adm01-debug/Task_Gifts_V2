-- Volta: o job e a funcao somem; os avisos ja entregues ficam.
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'pulse-survey-reminders';
DROP FUNCTION IF EXISTS public.send_pulse_survey_reminders();
