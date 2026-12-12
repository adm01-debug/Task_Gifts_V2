CREATE OR REPLACE FUNCTION public.two_factor_begin_setup()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
    totp_secret = [REDACTED],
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
$function$
