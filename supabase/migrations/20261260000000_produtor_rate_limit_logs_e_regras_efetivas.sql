-- Liga as regras de rate_limit_rules ao bloqueio real das Edge Functions e cria
-- o produtor de rate_limit_logs.
--
-- Antes: nenhuma camada gravava em rate_limit_logs (o painel de logs mostrava
-- zero para sempre) e as regras de rate_limit_rules eram decorativas: o limite
-- aplicado vinha do RATE_LIMITS codificado no proprio codigo da Edge Function,
-- sem consultar o banco. O administrador ligava/desligava uma regra e nada
-- mudava de comportamento.
--
-- Depois: rate_limit_regra_efetiva() devolve a regra que vale para o endpoint
-- (usada pelo guard compartilhado das Edge Functions) e rate_limit_registrar()
-- grava o evento bloqueado em rate_limit_logs. As duas so podem ser executadas
-- por service_role; anon e authenticated nao alcancam.

CREATE OR REPLACE FUNCTION public.rate_limit_regra_efetiva(p_endpoint text)
RETURNS TABLE (
  regra_id uuid,
  nome text,
  endpoint_pattern text,
  requests_per_minute integer,
  requests_per_hour integer,
  block_duration_minutes integer,
  is_active boolean,
  applies_to_authenticated boolean,
  applies_to_anonymous boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.id,
         r.name,
         r.endpoint_pattern,
         r.requests_per_minute,
         r.requests_per_hour,
         r.block_duration_minutes,
         r.is_active,
         r.applies_to_authenticated,
         r.applies_to_anonymous
  FROM public.rate_limit_rules r
  WHERE r.endpoint_pattern = p_endpoint
     OR (r.endpoint_pattern LIKE '%*%' AND p_endpoint LIKE replace(r.endpoint_pattern, '*', '%'))
  ORDER BY (r.endpoint_pattern = p_endpoint) DESC,
           length(replace(r.endpoint_pattern, '*', '')) DESC,
           r.created_at
  LIMIT 1;
$$;

COMMENT ON FUNCTION public.rate_limit_regra_efetiva(text) IS
  'Regra de rate limit aplicavel a um endpoint (/functions/<nome>). Prioriza match exato e, entre padroes com wildcard, o prefixo literal mais longo. Devolve regra inativa tambem: quem chama decide o que fazer com is_active = false.';

CREATE OR REPLACE FUNCTION public.rate_limit_registrar(
  p_ip text,
  p_user_id uuid,
  p_endpoint text,
  p_method text,
  p_request_count integer,
  p_window_seconds integer,
  p_user_agent text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

COMMENT ON FUNCTION public.rate_limit_registrar(text, uuid, text, text, integer, integer, text) IS
  'Grava um evento de rate limit bloqueado em rate_limit_logs. Chamada exclusiva das Edge Functions (service_role).';

REVOKE ALL ON FUNCTION public.rate_limit_regra_efetiva(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rate_limit_regra_efetiva(text) FROM anon;
REVOKE ALL ON FUNCTION public.rate_limit_regra_efetiva(text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.rate_limit_regra_efetiva(text) TO service_role;

REVOKE ALL ON FUNCTION public.rate_limit_registrar(text, uuid, text, text, integer, integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rate_limit_registrar(text, uuid, text, text, integer, integer, text) FROM anon;
REVOKE ALL ON FUNCTION public.rate_limit_registrar(text, uuid, text, text, integer, integer, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.rate_limit_registrar(text, uuid, text, text, integer, integer, text) TO service_role;

-- Regras por funcao com os limites que ja estavam codificados no RATE_LIMITS,
-- para que o guard passe a consultar o banco sem alterar o comportamento atual.
-- requests_per_hour = 60 x requests_per_minute: o teto horario nunca fica mais
-- apertado que o ritmo que o limite por minuto ja permite.
INSERT INTO public.rate_limit_rules (name, endpoint_pattern, requests_per_minute, requests_per_hour, block_duration_minutes)
SELECT v.name, v.endpoint_pattern, v.requests_per_minute, v.requests_per_hour, v.block_duration_minutes
FROM (VALUES
  ('AI Coach', '/functions/ai-coach', 10, 600, 15),
  ('Recomendacoes de Trilha', '/functions/trail-recommendations', 10, 600, 15),
  ('Alertas de Competencia', '/functions/competency-alerts', 30, 1800, 15),
  ('Previsao de Churn', '/functions/churn-prediction', 10, 600, 15),
  ('Quiz por IA', '/functions/generate-quiz-questions', 10, 600, 15)
) AS v(name, endpoint_pattern, requests_per_minute, requests_per_hour, block_duration_minutes)
WHERE NOT EXISTS (
  SELECT 1 FROM public.rate_limit_rules r WHERE r.endpoint_pattern = v.endpoint_pattern
);

-- NOTA: as regras /auth/* (Login, Password Reset, 2FA Verify) nao sao consumidas
-- pelo guard das Edge Functions porque o login do Supabase Auth roda no GoTrue,
-- fora do alcance deste repositorio. Ficam registradas e sao apenas
-- informativas ate existir uma camada nossa na frente do /auth.