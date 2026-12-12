CREATE OR REPLACE FUNCTION public.rate_limit_registrar(p_ip text, p_user_id uuid, p_endpoint text, p_method text, p_request_count integer, p_window_seconds integer, p_user_agent text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  INSERT INTO public.rate_limit_logs (
    ip_address,
    user_id,
    endpoint,
    method,
    request_count,
    window_start,
    window_end,
    was_blocked,
    user_agent
  )
  VALUES (
    -- IP invalido/indisponivel nao pode derrubar a gravacao do evento; fica
    -- registrado como 0.0.0.0 (endereco nao roteavel) em vez de perder o log.
    CASE WHEN p_ip ~ '^[0-9a-fA-F:.]+$' THEN p_ip::inet ELSE '0.0.0.0'::inet END,
    -- Usuario desconhecido (JWT de conta removida) vira NULL em vez de violar a FK.
    (SELECT u.id FROM auth.users u WHERE u.id = p_user_id),
    p_endpoint,
    coalesce(nullif(p_method, ''), 'POST'),
    greatest(coalesce(p_request_count, 1), 1),
    now(),
    now() + make_interval(secs => greatest(coalesce(p_window_seconds, 60), 1)),
    true,
    p_user_agent
  )
  RETURNING id;
$function$
