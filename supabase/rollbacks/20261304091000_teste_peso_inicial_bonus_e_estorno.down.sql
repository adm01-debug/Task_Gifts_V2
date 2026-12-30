-- Volta da 20261304091000_teste_peso_inicial_bonus_e_estorno.sql.
-- O teste so levanta excecao quando a regra esta errada: nao cria nada, entao nao ha
-- o que desfazer. O arquivo existe para a conferencia saber que nada fica para tras.
DO $volta$
BEGIN
  RAISE NOTICE 'teste da E456: nada a desfazer';
END
$volta$;
