-- fix(cron): remove job fantasma update-profile-name-daily
--
-- Contexto: job criado diretamente no banco (fora do controle de versao).
-- Rodava e renomeava o perfil 69cd2b25 (ti@promobrindes.com.br) para
-- 'Abner Pereira N' com um contador crescente (dado ficticio que corrompeu
-- o display_name do admin).
--
-- Verificado em 2026-12-11 21:57 UTC: o job nao esta mais em cron.job
-- (jobid 12 ausente); o display_name permanece 'Abner Pereira 25'.
--
-- Acoes:
-- 1) Garante que o job nao exista (idempotente; guarda contra recriacao manual).
-- 2) Remove o contador do display_name em vez de inventar um nome novo:
--    'Abner Pereira 25' -> 'Abner Pereira' (preserva o nome real da pessoa).

DO $$
BEGIN
  PERFORM cron.unschedule('update-profile-name-daily');
EXCEPTION WHEN OTHERS THEN
  NULL;
END;$$;

UPDATE public.profiles
SET display_name = regexp_replace(display_name, E'\\s+\\d+$', ''),
    updated_at   = now()
WHERE id = '69cd2b25-189d-47f8-99eb-33cb5bda9267'
  AND display_name ~* E'^Abner Pereira\\s+\\d+$';
