-- Desfazer de 20261305163000_ritos_cron_e_fila.sql
BEGIN;

DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname = 'cron') THEN DELETE FROM cron.job WHERE jobname = 'e456-ritos-vencer'; END IF; END $$;

DROP FUNCTION IF EXISTS public.meus_ritos_pendentes();

COMMIT;
