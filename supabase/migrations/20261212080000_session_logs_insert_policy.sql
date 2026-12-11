-- session_logs: a tabela tem GRANT INSERT para authenticated mas nenhuma policy
-- de INSERT, o que faz o RLS bloquear qualquer tentativa de escrita direta.
-- A insercao real acontece via detect-new-device (service role, ignora RLS),
-- mas a policy deve existir para que futuras chamadas autenticadas (ex.: logging
-- de refreshes) funcionem sem surpresa.

DROP POLICY IF EXISTS "Users can insert own sessions" ON public.session_logs;

CREATE POLICY "Users can insert own sessions"
ON public.session_logs
AS PERMISSIVE
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

NOTIFY pgrst, 'reload schema';