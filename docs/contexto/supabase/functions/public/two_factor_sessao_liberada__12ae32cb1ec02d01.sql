CREATE OR REPLACE FUNCTION public._two_factor_sessao_liberada()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT auth.uid() IS NULL
      OR NOT EXISTS (
           SELECT 1 FROM public.user_two_factor
            WHERE user_id = auth.uid() AND is_enabled)
      OR EXISTS (
           SELECT 1 FROM public.two_factor_sessions
            WHERE user_id = auth.uid()
              AND session_id = public._two_factor_sessao_atual()
              AND expires_at > now());
$function$
