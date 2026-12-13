CREATE OR REPLACE FUNCTION public.two_factor_confirm_setup(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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

  PERFORM public._two_factor_registrar_sessao(v_uid);

  RETURN jsonb_build_object('ok', true, 'is_enabled', true);
END;
$function$
