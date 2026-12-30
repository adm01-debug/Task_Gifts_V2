-- Volta: as duas tabelas tecnicas saem da trilha e a funcao de descarte some.
-- (a trilha ja gravada em registros_excluidos fica: ela nunca se apaga)
DROP FUNCTION IF EXISTS public.descartar_registro_tecnico(text, interval, integer);
DROP TRIGGER IF EXISTS zz_exclusao_logica ON public.query_telemetry;
DROP TRIGGER IF EXISTS zz_exclusao_logica_inicio ON public.query_telemetry;
DROP TRIGGER IF EXISTS zz_exclusao_logica_uma_por_vez ON public.query_telemetry;
DROP TRIGGER IF EXISTS zz_exclusao_logica ON public.webauthn_challenges;
DROP TRIGGER IF EXISTS zz_exclusao_logica_inicio ON public.webauthn_challenges;
DROP TRIGGER IF EXISTS zz_exclusao_logica_uma_por_vez ON public.webauthn_challenges;