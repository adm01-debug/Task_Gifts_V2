CREATE OR REPLACE FUNCTION public.two_factor_disable(p_code text DEFAULT NULL::text)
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

  -- Sem fator inscrito a sessao registrada nao vale mais nada.
  PERFORM public._two_factor_limpar_sessoes(v_uid, false);

  RETURN jsonb_build_object('ok', true, 'was_enabled', true);
END;
$function$
