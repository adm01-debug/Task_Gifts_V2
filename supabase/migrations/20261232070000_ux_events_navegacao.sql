-- =============================================================================
-- ux_events: page_view first-party por rota (etapa 193 do plano de UX)
-- -----------------------------------------------------------------------------
-- Base dos KPIs de navegacao (rotas mortas, uso do menu, funil). O front
-- grava em lote a partir do hook useRouteTelemetry; a consulta de admin fica na
-- aba "Navegacao" de /admin/telemetria.
--
-- Decisoes que a revisao do plano exigiu:
--   * route_pattern guarda o padrao (`/trails/:id`), nunca o id real, e o front
--     corta query e hash antes de gravar.
--   * Policy de INSERT apenas para `authenticated`: o hook nao enfileira sem
--     sessao, entao page_view anonimo (login, reset de senha) fica fora da
--     medicao de proposito — nao ha policy para `anon`.
--   * Leitura e DELETE so para admin, com o mesmo has_role() de query_telemetry.
--
-- Idempotente: CREATE TABLE/INDEX IF NOT EXISTS e DROP POLICY IF EXISTS antes
-- de cada CREATE POLICY. Nao altera dados existentes.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.ux_events (
  id BIGSERIAL PRIMARY KEY,
  event TEXT NOT NULL,
  route_pattern TEXT NOT NULL,
  prev_pattern TEXT,
  nav_type TEXT,
  viewport TEXT NOT NULL DEFAULT 'm',
  role TEXT,
  release TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ux_events_event_check CHECK (event IN ('page_view')),
  CONSTRAINT ux_events_viewport_check CHECK (viewport IN ('m', 'd')),
  CONSTRAINT ux_events_route_pattern_check CHECK (char_length(route_pattern) <= 200)
);

COMMENT ON TABLE public.ux_events IS
  'Evento de navegacao do front (page_view por rota). Escrita em lote pelo hook useRouteTelemetry; leitura na aba Navegacao de /admin/telemetria.';
COMMENT ON COLUMN public.ux_events.route_pattern IS
  'Padrao da rota com ids normalizados para :id (/trails/abc123 vira /trails/:id). Nunca guarda query, hash nem id real.';
COMMENT ON COLUMN public.ux_events.nav_type IS
  'PUSH, POP ou REPLACE, direto do useNavigationType.';
COMMENT ON COLUMN public.ux_events.viewport IS
  'm abaixo de 768 px, d a partir disso. Relatorio nunca mistura os dois.';

ALTER TABLE public.ux_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuarios logados registram navegacao" ON public.ux_events;
CREATE POLICY "Usuarios logados registram navegacao"
  ON public.ux_events FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admins leem navegacao" ON public.ux_events;
CREATE POLICY "Admins leem navegacao"
  ON public.ux_events FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins limpam navegacao" ON public.ux_events;
CREATE POLICY "Admins limpam navegacao"
  ON public.ux_events FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

GRANT SELECT, DELETE ON public.ux_events TO authenticated;
GRANT INSERT ON public.ux_events TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.ux_events_id_seq TO authenticated;

CREATE INDEX IF NOT EXISTS idx_ux_events_occurred_at ON public.ux_events (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_ux_events_rota ON public.ux_events (route_pattern, occurred_at DESC);
