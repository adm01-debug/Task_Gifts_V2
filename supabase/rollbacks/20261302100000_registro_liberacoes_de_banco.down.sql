-- Volta da 20261302100000_registro_liberacoes_de_banco.sql.
-- Uso: psql -f 20261302100000_registro_liberacoes_de_banco.down.sql
-- Remove somente o que a migration criou. Nao toca em tabela ou funcao preexistente.
--
-- A tabela e trilha permanente (quem liberou, qual PR, qual commit, com que prova):
-- o status de commit some depois do merge, este registro nao. Por isso a tabela so
-- pode sair VAZIA. Havendo qualquer linha, o desfazer recusa com erro e nada e apagado.

DROP FUNCTION IF EXISTS public.registrar_liberacao_de_banco(integer, text, text, text);

DO $confere_trilha$
DECLARE
  v_linhas bigint;
BEGIN
  IF to_regclass('public.liberacoes_de_banco') IS NULL THEN
    RAISE NOTICE 'desfazer ok: tabela liberacoes_de_banco nao existe, nada a remover.';
    RETURN;
  END IF;

  EXECUTE 'SELECT count(*) FROM public.liberacoes_de_banco' INTO v_linhas;

  IF v_linhas > 0 THEN
    RAISE EXCEPTION
      'desfazer recusado: public.liberacoes_de_banco tem % linha(s) de trilha permanente. '
      'A tabela so pode cair vazia; preserve ou exporte o registro antes.', v_linhas
      USING HINT = 'Este registro e a unica prova de quem liberou DDL em producao depois do merge.';
  END IF;

  RAISE NOTICE 'desfazer ok: liberacoes_de_banco vazia (0 linhas), tabela pode sair.';
END
$confere_trilha$;

DROP TABLE IF EXISTS public.liberacoes_de_banco;
