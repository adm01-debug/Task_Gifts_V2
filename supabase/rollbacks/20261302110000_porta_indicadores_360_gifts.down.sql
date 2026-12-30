-- Volta da 20261302110000_porta_indicadores_360_gifts.sql (E338).
-- Uso: psql -f 20261302110000_porta_indicadores_360_gifts.down.sql
-- Remove somente o que a migration criou. Nao toca em tabela ou funcao preexistente.

DROP FUNCTION IF EXISTS public.indicadores_360_cadastrar_chave(text, text, text, timestamptz);
DROP FUNCTION IF EXISTS public.indicadores_360_gifts(text);
DROP TABLE IF EXISTS public.indicadores_360_chaves;