-- Desfaz a trilha permanente de liberacoes de banco.
--
-- A tabela guarda auditoria de DDL em producao: desfazer apaga o registro.
-- Rode so em banco descartavel ou com export de `liberacoes_de_banco` feito antes.
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.registrar_liberacao_de_banco(integer, text, text, text);
DROP TABLE IF EXISTS public.liberacoes_de_banco;
COMMIT;
