CREATE OR REPLACE FUNCTION public._two_factor_consume(p_uid uuid, p_code text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
