-- fix(cron): remove job fantasma update-profile-name-daily
--
-- Contexto: job criado diretamente no banco (fora do controle de versao).
-- Roda diariamente e renomeia o perfil 69cd2b25 (ti@promobrindes.com.br)
-- para 'Abner Pereira N' -- dado ficticio que corrompeu o display_name do admin.
--
-- Acoes:
-- 1) Remove o job cron do banco (idempotente).
-- 2) Reverte o display_name ao valor correto.

DO $$
BEGIN
  PERFORM cron.unschedule('update-profile-name-daily');
EXCEPTION WHEN OTHERS THEN
  NULL;
END;$$;

UPDATE public.profiles
SET display_name = 'TI Promo',
    updated_at   = now()
WHERE id = '69cd2b25-189d-47f8-99eb-33cb5bda9267'
  AND display_name ~* E'^Abner Pereira\\s*\\d*$';
