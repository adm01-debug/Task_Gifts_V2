CREATE OR REPLACE FUNCTION public._base32_decode(p_secret text)
 RETURNS bytea
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
