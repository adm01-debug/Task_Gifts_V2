-- Ledger das aplicacoes manuais ------------------------------------------------
-- Quando uma migration precisa ir a producao antes do merge (DDL autorizada pelo
-- dono), a aplicacao e' feita pela Management API e fica registrada aqui: quem
-- aplicou, quando e a que versao corresponde. Sem esta tabela o banco ganha
-- objeto que nenhuma migration declara e a guarda de drift acusa.
-- Nasceu em 16/12/2026 com as versoes 20261297000000 a 20261300000000.
CREATE TABLE IF NOT EXISTS _internal.migration_log (
  id bigserial PRIMARY KEY,
  versao text NOT NULL,
  arquivo text NOT NULL,
  aplicada_em timestamptz NOT NULL DEFAULT now(),
  origem text NOT NULL DEFAULT 'manual'
);
CREATE UNIQUE INDEX IF NOT EXISTS migration_log_versao_arquivo_key
  ON _internal.migration_log (versao, arquivo);
COMMENT ON TABLE _internal.migration_log IS
  'Quais migrations foram aplicadas fora do fluxo automatico, com data e origem.';
REVOKE ALL ON _internal.migration_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON _internal.migration_log TO service_role;
GRANT USAGE, SELECT ON SEQUENCE _internal.migration_log_id_seq TO service_role;
