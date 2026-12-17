-- Etapa 197 do PLANO-200-ETAPAS-UX-NAVEGACAO.md: o painel "Saude da navegacao"
-- le todos os eventos de UX, nao so page_view. A tabela da etapa 193 nasceu com
-- CHECK (event IN ('page_view')) — amplia para a lista fechada que o front ja
-- emite (trackEventos.ts, `NomeDeEvento` + os 4 de formulario da etapa 195).
--
-- Idempotente: DROP CONSTRAINT IF EXISTS antes do ADD.

ALTER TABLE public.ux_events DROP CONSTRAINT IF EXISTS ux_events_event_check;

ALTER TABLE public.ux_events
  ADD CONSTRAINT ux_events_event_check
  CHECK (event IN (
    'page_view',
    'nav_back',
    'route_404',
    'vital',
    'form_start',
    'form_submit_ok',
    'form_submit_error',
    'form_abandon'
  ));
