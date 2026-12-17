-- 2FA com verificação no servidor.
--
-- Antes: `twoFactorService` lia `totp_secret` do navegador (RLS permitia SELECT
-- do próprio registro), validava o código no cliente e podia desabilitar o 2FA
-- gravando `verified_at = ''` numa coluna timestamptz (erro fatal em runtime).
-- Consequência: qualquer sessão roubada lia o segredo e forjava códigos para
-- sempre, e a desativação do 2FA simplesmente falhava.
--
-- Depois: o segredo nunca sai do banco. Toda validação de código TOTP, de
-- recuperação e de desativação acontece nestas RPCs SECURITY DEFINER, que
-- também aplicam bloqueio progressivo contra força bruta de 6 dígitos.
--
-- Contrato consumido por: `supabase/functions/two-factor/` e
-- `src/services/twoFactorService.ts`.

-- ── 1. Colunas de apoio ──────────────────────────────────────────────────────
ALTER TABLE public.user_two_factor
  ADD COLUMN IF NOT EXISTS recovery_codes_hashed text[],
  ADD COLUMN IF NOT EXISTS failed_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS locked_until timestamptz,
  ADD COLUMN IF NOT EXISTS last_verified_at timestamptz;

COMMENT ON COLUMN public.user_two_factor.recovery_codes_hashed IS
  'SHA-256 (hex) dos códigos de recuperação. Consumido uma vez por uso; o texto claro só é devolvido no setup.';
COMMENT ON COLUMN public.user_two_factor.failed_attempts IS
  'Tentativas de código inválidas desde o último sucesso. 5 falhas travam por 15 minutos.';
COMMENT ON COLUMN public.user_two_factor.last_verified_at IS
  'Último código válido apresentado. Desativar o 2FA exige um código válido nos 5 minutos anteriores.';

-- ── 2. O cliente perde a escrita e a leitura do segredo ──────────────────────
-- GRANT por coluna: `totp_secret`, `backup_codes`, `recovery_codes_hashed`,
-- `failed_attempts` e `locked_until` ficam visíveis só para as RPCs abaixo.
REVOKE ALL ON public.user_two_factor FROM authenticated, anon;
GRANT SELECT (id, user_id, is_enabled, verified_at, created_at, updated_at)
  ON public.user_two_factor TO authenticated;

-- ── 3. Base32 + TOTP (RFC 6238) em PL/pgSQL ──────────────────────────────────
CREATE OR REPLACE FUNCTION public._base32_decode(p_secret text)
RETURNS bytea
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_alphabet CONSTANT text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  v_clean text := upper(regexp_replace(coalesce(p_secret, ''), '[^A-Za-z2-7]', '', 'g'));
  v_buffer bigint := 0;
  v_bits integer := 0;
  v_out bytea := ''::bytea;
  v_idx integer;
  i integer;
BEGIN
  FOR i IN 1..length(v_clean) LOOP
    v_idx := strpos(v_alphabet, substr(v_clean, i, 1)) - 1;
    IF v_idx < 0 THEN
      RAISE EXCEPTION 'segredo base32 inválido';
    END IF;
    v_buffer := (v_buffer << 5) | v_idx;
    v_bits := v_bits + 5;
    IF v_bits >= 8 THEN
      v_bits := v_bits - 8;
      v_out := v_out || set_byte('\x00'::bytea, 0, ((v_buffer >> v_bits) & 255)::integer);
      v_buffer := v_buffer & ((1::bigint << v_bits) - 1);
    END IF;
  END LOOP;
  RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION public._totp_code(p_secret text, p_counter bigint)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_msg bytea := '\x0000000000000000'::bytea;
  v_hash bytea;
  v_offset integer;
  v_bin bigint;
  i integer;
BEGIN
  FOR i IN 0..7 LOOP
    v_msg := set_byte(v_msg, i, ((p_counter >> (8 * (7 - i))) & 255)::integer);
  END LOOP;
  v_hash := extensions.hmac(v_msg, public._base32_decode(p_secret), 'sha1');
  v_offset := get_byte(v_hash, 19) & 15;
  v_bin := ((get_byte(v_hash, v_offset) & 127)::bigint << 24)
         | (get_byte(v_hash, v_offset + 1)::bigint << 16)
         | (get_byte(v_hash, v_offset + 2)::bigint << 8)
         | get_byte(v_hash, v_offset + 3)::bigint;
  RETURN lpad((v_bin % 1000000)::text, 6, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public._totp_validate(p_secret text, p_code text, p_window integer DEFAULT 1)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_counter bigint := floor(extract(epoch FROM now()) / 30)::bigint;
  i integer;
BEGIN
  IF p_secret IS NULL OR p_secret = '' THEN
    RETURN false;
  END IF;
  IF coalesce(p_code, '') !~ '^[0-9]{6}$' THEN
    RETURN false;
  END IF;
  FOR i IN -p_window..p_window LOOP
    IF public._totp_code(p_secret, v_counter + i) = p_code THEN
      RETURN true;
    END IF;
  END LOOP;
  RETURN false;
END;
$$;

-- ── 4. Consumo de código (TOTP ou recuperação) com bloqueio progressivo ──────
-- Retorna: 'ok' | 'invalid' | 'locked' | 'none'
CREATE OR REPLACE FUNCTION public._two_factor_consume(p_uid uuid, p_code text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.user_two_factor%ROWTYPE;
  v_hash text;
BEGIN
  SELECT * INTO v_row FROM public.user_two_factor WHERE user_id = p_uid FOR UPDATE;
  IF NOT FOUND THEN
    RETURN 'none';
  END IF;
  IF v_row.locked_until IS NOT NULL AND v_row.locked_until > now() THEN
    RETURN 'locked';
  END IF;

  v_hash := encode(sha256(convert_to(upper(coalesce(p_code, '')), 'UTF8')), 'hex');
  IF v_row.recovery_codes_hashed IS NOT NULL AND v_hash = ANY (v_row.recovery_codes_hashed) THEN
    UPDATE public.user_two_factor
       SET recovery_codes_hashed = array_remove(v_row.recovery_codes_hashed, v_hash),
           failed_attempts = 0,
           locked_until = NULL,
           last_verified_at = now()
     WHERE user_id = p_uid;
    RETURN 'ok';
  END IF;

  IF public._totp_validate(v_row.totp_secret, coalesce(p_code, ''), 1) THEN
    UPDATE public.user_two_factor
       SET failed_attempts = 0, locked_until = NULL, last_verified_at = now()
     WHERE user_id = p_uid;
    RETURN 'ok';
  END IF;

  UPDATE public.user_two_factor
     SET failed_attempts = coalesce(failed_attempts, 0) + 1,
         locked_until = CASE
           WHEN coalesce(failed_attempts, 0) + 1 >= 5 THEN now() + interval '15 minutes'
           ELSE locked_until
         END
   WHERE user_id = p_uid;
  RETURN 'invalid';
END;
$$;

-- ── 5. RPCs chamadas pela edge function `two-factor` ─────────────────────────
CREATE OR REPLACE FUNCTION public.two_factor_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.user_two_factor%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'não autenticado' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_row FROM public.user_two_factor WHERE user_id = v_uid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', true, 'is_enabled', false, 'verified_at', NULL, 'recovery_codes_left', 0);
  END IF;
  RETURN jsonb_build_object(
    'ok', true,
    'is_enabled', v_row.is_enabled,
    'verified_at', v_row.verified_at,
    'recovery_codes_left', coalesce(array_length(v_row.recovery_codes_hashed, 1), 0),
    'locked_until', v_row.locked_until
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.two_factor_begin_setup()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_alphabet CONSTANT text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  v_uid uuid := auth.uid();
  v_secret text := '';
  v_email text;
  v_codes text[] := '{}';
  v_hashes text[] := '{}';
  v_plain text;
  v_existing public.user_two_factor%ROWTYPE;
  i integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'não autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_existing FROM public.user_two_factor WHERE user_id = v_uid;
  IF FOUND AND v_existing.is_enabled THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_enabled');
  END IF;

  -- 160 bits de entropia em base32; `% 32` sobre byte não tem viés (256/32 = 8).
  FOR i IN 1..32 LOOP
    v_secret := v_secret || substr(v_alphabet, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 32), 1);
  END LOOP;

  FOR i IN 1..8 LOOP
    v_plain := upper(encode(extensions.gen_random_bytes(5), 'hex'));
    v_codes := array_append(v_codes, v_plain);
    v_hashes := array_append(v_hashes, encode(sha256(convert_to(v_plain, 'UTF8')), 'hex'));
  END LOOP;

  INSERT INTO public.user_two_factor (
    user_id, totp_secret, backup_codes, recovery_codes_hashed,
    is_enabled, verified_at, failed_attempts, locked_until
  ) VALUES (
    v_uid, v_secret, '{}', v_hashes, false, NULL, 0, NULL
  )
  ON CONFLICT (user_id) DO UPDATE SET
    totp_secret = excluded.totp_secret,
    backup_codes = '{}',
    recovery_codes_hashed = excluded.recovery_codes_hashed,
    is_enabled = false,
    verified_at = NULL,
    failed_attempts = 0,
    locked_until = NULL,
    last_verified_at = NULL;

  SELECT coalesce(nullif(email, ''), 'user') INTO v_email FROM auth.users WHERE id = v_uid;
  v_email := coalesce(v_email, 'user');

  RETURN jsonb_build_object(
    'ok', true,
    'secret', v_secret,
    'otpauth_uri',
      'otpauth://totp/GameficaRH:' || replace(replace(v_email, '@', '%40'), ' ', '%20')
      || '?secret=' || v_secret
      || '&issuer=GameficaRH&algorithm=SHA1&digits=6&period=30',
    'recovery_codes', to_jsonb(v_codes)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.two_factor_confirm_setup(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_state text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'não autenticado' USING ERRCODE = '42501';
  END IF;

  v_state := public._two_factor_consume(v_uid, p_code);
  IF v_state = 'none' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_configured');
  END IF;
  IF v_state = 'locked' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'locked');
  END IF;
  IF v_state <> 'ok' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_code');
  END IF;

  UPDATE public.user_two_factor
     SET is_enabled = true, verified_at = now()
   WHERE user_id = v_uid;

  RETURN jsonb_build_object('ok', true, 'is_enabled', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.two_factor_verify(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.user_two_factor%ROWTYPE;
  v_state text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'não autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.user_two_factor WHERE user_id = v_uid;
  -- Conta sem 2FA não é erro: quem chamou decide o padrão (login libera,
  -- reautenticação nega).
  IF NOT FOUND OR NOT v_row.is_enabled THEN
    RETURN jsonb_build_object('ok', true, 'two_factor_active', false, 'valid', false);
  END IF;

  v_state := public._two_factor_consume(v_uid, p_code);
  IF v_state = 'locked' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'locked', 'two_factor_active', true, 'valid', false);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'two_factor_active', true,
    'valid', v_state = 'ok'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.two_factor_disable(p_code text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.user_two_factor%ROWTYPE;
  v_state text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'não autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.user_two_factor WHERE user_id = v_uid;
  IF NOT FOUND OR NOT v_row.is_enabled THEN
    RETURN jsonb_build_object('ok', true, 'was_enabled', false);
  END IF;

  -- Desativar 2FA é ação sensível: uma sessão roubada não pode desligar o
  -- segundo fator sozinha. Aceita duas provas, na ordem:
  --   a) o código agora (`p_code`) — uso direto pela API;
  --   b) código válido nos últimos 5 minutos — a tela de desativar já passa
  --      pela reautenticação, que consome o código; pedir de novo seria atrito
  --      sem ganho de segurança.
  IF p_code IS NOT NULL AND p_code <> '' THEN
    v_state := public._two_factor_consume(v_uid, p_code);
    IF v_state = 'locked' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'locked');
    END IF;
    IF v_state <> 'ok' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_code');
    END IF;
  ELSIF v_row.last_verified_at IS NULL
        OR v_row.last_verified_at < now() - interval '5 minutes' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'reauth_required');
  END IF;

  UPDATE public.user_two_factor
     SET is_enabled = false,
         verified_at = NULL,
         totp_secret = NULL,
         backup_codes = '{}',
         recovery_codes_hashed = '{}',
         failed_attempts = 0,
         locked_until = NULL,
         last_verified_at = NULL
   WHERE user_id = v_uid;

  RETURN jsonb_build_object('ok', true, 'was_enabled', true);
END;
$$;

-- ── 6. Exposição mínima ──────────────────────────────────────────────────────
REVOKE ALL ON FUNCTION public._base32_decode(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._totp_code(text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._totp_validate(text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._two_factor_consume(uuid, text) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.two_factor_status() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.two_factor_begin_setup() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.two_factor_confirm_setup(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.two_factor_verify(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.two_factor_disable(text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.two_factor_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.two_factor_begin_setup() TO authenticated;
GRANT EXECUTE ON FUNCTION public.two_factor_confirm_setup(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.two_factor_verify(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.two_factor_disable(text) TO authenticated;