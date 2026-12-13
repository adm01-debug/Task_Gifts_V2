CREATE OR REPLACE FUNCTION public._two_factor_limpar_sessoes(p_uid uuid, p_manter_atual boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_sess text;
BEGIN
  -- Sem DELETE: a linha nao some, mas deixa de valer (o gate exige
  -- expires_at > now()). Vencimento e' reversivel e nao perde historico.
  IF to_regclass('public.two_factor_sessions') IS NULL THEN
    RETURN;
  END IF;

  v_sess := public._two_factor_sessao_atual();

  UPDATE public.two_factor_sessions
     SET expires_at = now()
   WHERE user_id = p_uid
     AND expires_at > now()
     AND (NOT p_manter_atual OR session_id IS DISTINCT FROM v_sess);
END;
$function$
