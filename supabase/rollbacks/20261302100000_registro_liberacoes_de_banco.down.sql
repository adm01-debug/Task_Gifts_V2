-- Volta da 20261302100000_registro_liberacoes_de_banco.sql.
-- Uso: psql -f 20261302100000_registro_liberacoes_de_banco.down.sql
-- Remove somente o que a migration criou. Nao toca em tabela ou funcao preexistente.

DROP FUNCTION IF EXISTS public.registrar_liberacao_de_banco(integer, text, text, text);
DROP TABLE IF EXISTS public.liberacoes_de_banco;
