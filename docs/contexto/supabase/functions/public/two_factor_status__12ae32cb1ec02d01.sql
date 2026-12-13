CREATE OR REPLACE FUNCTION public.two_factor_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.user_two_factor%ROWTYPE;
  v_sess text;
  v_liberada boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'não autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.user_two_factor WHERE user_id = v_uid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', true, 'is_enabled', false, 'verified_at', NULL,
                              'recovery_codes_left', 0, 'session_verified', true);
  END IF;

  v_sess := public._two_factor_sessao_atual();
  v_liberada := EXISTS (
    SELECT 1 FROM public.two_factor_sessions
     WHERE user_id = v_uid AND session_id = v_sess AND expires_at > now()
  );

  RETURN jsonb_build_object(
    'ok', true,
    'is_enabled', v_row.is_enabled,
    'verified_at', v_row.verified_at,
    'recovery_codes_left', coalesce(array_length(v_row.recovery_codes_hashed, 1), 0),
    'locked_until', v_row.locked_until,
    -- Conta sem fator ativo não tem o que liberar: `true` mantém a UI quieta.
    'session_verified', (NOT v_row.is_enabled) OR v_liberada
  );
END;
$function$
