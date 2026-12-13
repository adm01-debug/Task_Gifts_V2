CREATE OR REPLACE FUNCTION public._two_factor_registrar_sessao(p_uid uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  INSERT INTO public.two_factor_sessions (user_id, session_id, expires_at)
  VALUES (p_uid, public._two_factor_sessao_atual(), now() + interval '12 hours')
  ON CONFLICT (user_id, session_id) DO UPDATE
    SET verified_at = now(),
        expires_at  = now() + interval '12 hours';

  -- Limpeza oportunista: sem cron próprio, a cada codigo aceito.
  PERFORM public._two_factor_limpar_sessoes(p_uid, true);
END;
$function$
