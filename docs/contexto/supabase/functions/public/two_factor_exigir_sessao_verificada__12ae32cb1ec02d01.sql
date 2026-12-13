CREATE OR REPLACE FUNCTION public.two_factor_exigir_sessao_verificada()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_sess text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.user_two_factor
     WHERE user_id = v_uid AND is_enabled
  ) THEN
    RETURN;
  END IF;

  v_sess := public._two_factor_sessao_atual();

  IF EXISTS (
    SELECT 1 FROM public.two_factor_sessions
     WHERE user_id = v_uid
       AND session_id = v_sess
       AND expires_at > now()
  ) THEN
    RETURN;
  END IF;

  RAISE EXCEPTION 'verificação em duas etapas necessária para esta sessão'
    USING ERRCODE = '42501',
          HINT = 'Confirme o código do aplicativo autenticador para continuar.';
END;
$function$
