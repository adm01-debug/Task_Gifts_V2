CREATE OR REPLACE FUNCTION public._totp_validate(p_secret text, p_code text, p_window integer DEFAULT 1)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
