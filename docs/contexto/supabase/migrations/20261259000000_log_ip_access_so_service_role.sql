REVOKE EXECUTE ON FUNCTION public.log_ip_access(inet, uuid, text, boolean, text, text)
  FROM anon, authenticated, PUBLIC

GRANT EXECUTE ON FUNCTION public.log_ip_access(inet, uuid, text, boolean, text, text)
  TO service_role

REVOKE EXECUTE ON FUNCTION public.is_ip_whitelisted(inet) FROM anon, authenticated, PUBLIC

REVOKE EXECUTE ON FUNCTION public.is_ip_blocked(inet) FROM anon, authenticated, PUBLIC

GRANT EXECUTE ON FUNCTION public.is_ip_whitelisted(inet) TO service_role

GRANT EXECUTE ON FUNCTION public.is_ip_blocked(inet) TO service_role

NOTIFY pgrst, 'reload schema'
