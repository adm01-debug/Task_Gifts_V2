-- Volta da 20261304100000_teste_porta_indicadores_360.sql.
-- A prova roda dentro de BEGIN ... ROLLBACK: nao deixa nada gravado.
DO $vazio$
BEGIN
  RAISE NOTICE 'teste da porta 360: nada a desfazer (roda em transacao descartada)';
END
$vazio$;
