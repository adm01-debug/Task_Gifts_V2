BEGIN;

-- 23) Trava: o cron diario do rito so com pg_cron e guarda para nao duplicar.
DO $blk$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
     AND EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'vencer_ritos_do_atraso') THEN
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'e456-ritos-vencer') THEN
      PERFORM cron.schedule('e456-ritos-vencer', '15 3 * * *',
        'SELECT public.vencer_ritos_do_atraso();');
    END IF;
  END IF;
END $blk$;

-- 24) Fila de propostas pendentes para quem pode decidir
CREATE OR REPLACE FUNCTION public.meus_ritos_pendentes()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT jsonb_build_object(
    'como_pessoa', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', a.id, 'titulo', a.titulo, 'sistema', a.sistema,
               'tipo', a.tipo, 'etapa_do_rito', a.etapa_do_rito, 'proposta_grau', a.proposta_grau,
               'ouvir_ate', a.ouvir_ate, 'contrapor_ate', a.contrapor_ate,
               'contestar_ate', a.contrapor_ate, 'julgar_ate', a.julgar_ate))
        FROM public.atraso_pendente_do_gestor a
       WHERE a.user_id = auth.uid()
         AND ((a.etapa_do_rito IN ('proposta', 'ouvida', 'confirmacao') AND a.decidido_em IS NULL)
              OR (a.etapa_do_rito = 'decidido' AND a.contrapor_ate IS NOT NULL
                  AND now() < a.contrapor_ate AND a.grau_decidido <> 'G0'))), '[]'::jsonb),
    'como_segunda_pessoa', CASE WHEN public.pode_ser_segunda_pessoa(auth.uid()) THEN
      COALESCE((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'titulo', a.titulo,
               'etapa_do_rito', a.etapa_do_rito, 'proposta_grau', a.proposta_grau,
               'ouvir_ate', a.ouvir_ate, 'julgar_ate', a.julgar_ate))
        FROM public.atraso_pendente_do_gestor a
       WHERE a.etapa_do_rito IN ('confirmacao', 'contestado')), '[]'::jsonb)
    ELSE '[]'::jsonb END,
    'prazos', public.regra_de_pontos_em_vigor());
$fn$;

REVOKE ALL ON FUNCTION public.meus_ritos_pendentes() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.meus_ritos_pendentes() TO authenticated, service_role;

COMMIT;