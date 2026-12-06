-- Etapa 199 do PLANO-200-ETAPAS-UX-NAVEGACAO.md: funil de fluxos.
--
-- Tabela propria em vez de `audit_logs`: `audit_logs.action` e ENUM
-- (20251212235443:2-26), entao gravar `flow_start`/`flow_done` exigiria
-- ALTER TYPE ... ADD VALUE em producao — DDL travada. Tambem evita inundar o
-- painel RealTimeAnalytics, que conta TODAS as linhas de audit_logs (:69).
--
-- Fluxo de login NAO esta aqui: antes da sessao nao existe auth.uid() e a
-- policy de audit_logs exige user_id = auth.uid(). Decidir medir login exige
-- policy de INSERT para `anon` — superficie pre-autenticacao, decisao do dono.

CREATE TABLE IF NOT EXISTS public.ux_flow_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flow text NOT NULL,
  phase text NOT NULL,
  step text,
  session_id uuid NOT NULL,
  viewport text NOT NULL DEFAULT 'd',
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  CONSTRAINT ux_flow_events_flow_check
    CHECK (flow IN ('resgate', 'ponto', 'kudos', 'trilha_modulo', 'missao_criar')),
  CONSTRAINT ux_flow_events_phase_check
    CHECK (phase IN ('flow_start', 'flow_step', 'flow_done', 'flow_error')),
  CONSTRAINT ux_flow_events_viewport_check CHECK (viewport IN ('m', 'd'))
);

CREATE INDEX IF NOT EXISTS idx_ux_flow_events_flow_quando
  ON public.ux_flow_events (flow, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_ux_flow_events_sessao
  ON public.ux_flow_events (session_id);

ALTER TABLE public.ux_flow_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "flow_events_insert_proprio" ON public.ux_flow_events;
CREATE POLICY "flow_events_insert_proprio"
  ON public.ux_flow_events AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "flow_events_select_proprio_ou_admin" ON public.ux_flow_events;
CREATE POLICY "flow_events_select_proprio_ou_admin"
  ON public.ux_flow_events AS PERMISSIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "flow_events_delete_proprio_ou_admin" ON public.ux_flow_events;
CREATE POLICY "flow_events_delete_proprio_ou_admin"
  ON public.ux_flow_events AS PERMISSIVE FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

GRANT SELECT, INSERT, DELETE ON public.ux_flow_events TO authenticated;

COMMENT ON TABLE public.ux_flow_events IS
  'Funil de fluxos (etapa 199). Nenhuma PII: so flow/phase/step/sessao/viewport. Abandono e calculado no relatorio (timeout 30 min), nunca no cliente.';
