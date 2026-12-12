CREATE OR REPLACE FUNCTION public._totp_code(p_secret text, p_counter bigint)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
