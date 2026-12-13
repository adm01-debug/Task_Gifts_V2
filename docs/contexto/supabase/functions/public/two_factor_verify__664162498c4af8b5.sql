CREATE OR REPLACE FUNCTION public.two_factor_verify(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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

  -- Aqui está a diferença para a versão anterior: código aceito libera a
  -- sessão, que é o que as portas de valor passam a exigir.
  IF v_state = 'ok' THEN
    PERFORM public._two_factor_registrar_sessao(v_uid);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'two_factor_active', true,
    'valid', v_state = 'ok'
  );
END;
$function$
