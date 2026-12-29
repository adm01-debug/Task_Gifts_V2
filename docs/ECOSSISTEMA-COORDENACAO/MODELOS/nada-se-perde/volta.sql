-- =============================================================================
-- NADA SE PERDE -- volta (desligar sem apagar nada)
-- -----------------------------------------------------------------------------
-- Tira os gatilhos e as funcoes. A tabela `registros_excluidos` e o historico
-- FICAM: a prova de quem excluiu o que continua no banco.
--
-- Antes de rodar, confira que a trilha nao vai perder nada:
--   SELECT tabela, count(*) FROM public.registros_excluidos
--    WHERE restaurado_em IS NULL GROUP BY 1 ORDER BY 2 DESC;
-- Registro excluido que ainda nao foi restaurado continua fora da tela depois
-- da volta. Se houver, restaure antes (ou aceite conscientemente a perda da
-- visibilidade -- o dado continua no jsonb).
-- =============================================================================

-- 1. Evento de criacao de tabela
DROP EVENT TRIGGER IF EXISTS nada_se_perde_tabela_nova;

-- 2. Gatilhos de todas as tabelas de public (os quatro tipos)
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT c.relname FROM pg_class c
            WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p')
              AND EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid
                           AND g.tgname LIKE 'zz_nada_se_perde_%')
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS zz_nada_se_perde_guarda ON public.%I', t.relname);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_nada_se_perde_inicio ON public.%I', t.relname);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_nada_se_perde_uma_por_vez ON public.%I', t.relname);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_nada_se_perde_sem_esvaziar ON public.%I', t.relname);
  END LOOP;
END $$;

-- 3. Funcoes do modelo. As da propria trilha (registros_excluidos_imutavel)
--    ficam: sem elas, a trilha poderia ser apagada por engano.
DROP FUNCTION IF EXISTS public.restaurar_registro_excluido(bigint);
DROP FUNCTION IF EXISTS public.listar_registros_excluidos(text, bigint, integer);
DROP FUNCTION IF EXISTS public.nada_se_perde_pode_administrar();
DROP FUNCTION IF EXISTS public.nada_se_perde_tabela_nova();
DROP FUNCTION IF EXISTS public.aplicar_trilha_exclusao();
DROP FUNCTION IF EXISTS public.barrar_truncate();
DROP FUNCTION IF EXISTS public.barrar_exclusao_em_massa();
DROP FUNCTION IF EXISTS public.arquivar_registro_excluido();

-- 4. Conferencia: deve voltar 0
SELECT count(*) AS gatilhos_restantes FROM pg_trigger WHERE tgname LIKE 'zz_nada_se_perde_%';
