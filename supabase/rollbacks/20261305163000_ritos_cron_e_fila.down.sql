-- Desfazer de 20261305163000_ritos_cron_e_fila.sql
BEGIN;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'e456-ritos-vencer';

DROP FUNCTION IF EXISTS public.meus_ritos_pendentes();

COMMIT;
