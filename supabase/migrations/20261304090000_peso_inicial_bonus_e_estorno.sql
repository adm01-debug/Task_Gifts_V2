-- E456 (2a parte): carga inicial da tabela de pesos, bonus da entrega com teto de
-- +100%, bonus "cobriu colega ausente" e estorno quando a tarefa reabre.
-- Regra: ESPEC-PESO-DE-TAREFA-E-ATRASO (2.4, 2.7 e 3). Aqui so entram os numeros.
--
-- A carga nao passa pelo gatilho de guarda de proposito: e dado inicial do
-- sistema, nao cadastro de pessoa. O gatilho e desligado dentro da transacao e
-- volta com a mesma configuracao; o arquivo pode rodar de novo sem duplicar.

ALTER TABLE public.pesos_tarefa
  ADD COLUMN IF NOT EXISTS codigo text,
  ADD COLUMN IF NOT EXISTS cargo text,
  ADD COLUMN IF NOT EXISTS dano_tipico smallint NOT NULL DEFAULT 0 CHECK (dano_tipico BETWEEN 0 AND 4),
  ADD COLUMN IF NOT EXISTS causa_externa text NOT NULL DEFAULT 'nao'
    CHECK (causa_externa IN ('nao', 'parcial', 'sim'));

COMMENT ON COLUMN public.pesos_tarefa.codigo IS
  'E456: codigo do gatilho no catalogo de tarefas (ex.: CH-01, FI-20).';
COMMENT ON COLUMN public.pesos_tarefa.cargo IS
  'E456: cargo que responde pela tarefa (coluna Cargo da tabela inicial).';
COMMENT ON COLUMN public.pesos_tarefa.dano_tipico IS
  'E456: dano usual quando a tarefa atrasa (0 a 4), sugestao no dossie do atraso.';
COMMENT ON COLUMN public.pesos_tarefa.causa_externa IS
  'E456: o sistema consegue provar causa de fora sozinho? sim, parcial ou nao.';

CREATE UNIQUE INDEX IF NOT EXISTS pesos_tarefa_codigo_uk
  ON public.pesos_tarefa (sistema, codigo)
  WHERE codigo IS NOT NULL;

ALTER TABLE public.pesos_tarefa DISABLE TRIGGER pesos_tarefa_guarda;

DO $antes$
BEGIN
  IF to_regprocedure('public.peso_do_caso(public.pesos_tarefa)') IS NULL THEN
    RAISE EXCEPTION 'falta public.peso_do_caso(public.pesos_tarefa): aplique a migracao 20261302120000 antes';
  END IF;
END
$antes$;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Champions'::text, 'CH-01'::text, 'Distribuir lead'::text, 0, 1, 2, 1, 1, false, false, true, 'pessoa'::text, 60, 'CH-01'::text, 'Coord. Comercial'::text, 2, 'parcial'::text),
  ('Champions'::text, 'CH-02'::text, 'Primeiro contato com a empresa'::text, 0, 1, 2, 0, 1, false, false, true, 'pessoa'::text, 60, 'CH-02'::text, 'Closer / SDR'::text, 4, 'parcial'::text),
  ('Champions'::text, 'CH-03'::text, 'Marcar lead qualificado ou descartado'::text, 0, 0, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'CH-03'::text, 'Closer / SDR'::text, 0, 'nao'::text),
  ('Champions'::text, 'CH-07'::text, 'Montar orcamento'::text, 0, 1, 2, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'CH-07'::text, 'Closer'::text, 4, 'sim'::text),
  ('Champions'::text, 'CH-08'::text, 'Follow-up do orcamento'::text, 0, 1, 1, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'CH-08'::text, 'Closer'::text, 2, 'sim'::text),
  ('Champions'::text, 'CH-09'::text, 'Retomar negociacao parada'::text, 0, 1, 1, 0, 0, false, false, true, 'pessoa'::text, 4320, 'CH-09'::text, 'Closer'::text, 2, 'nao'::text),
  ('Champions'::text, 'CH-12'::text, 'Completar dados de faturamento e entrega'::text, 1, 1, 0, 2, 0, false, false, true, 'pessoa'::text, 240, 'CH-12'::text, 'Closer'::text, 3, 'sim'::text),
  ('Champions'::text, 'CH-14'::text, 'Credito reprovado: negociar pagamento antecipado'::text, 1, 2, 1, 1, 0, false, false, true, 'pessoa'::text, 240, 'CH-14'::text, 'Closer'::text, 4, 'sim'::text),
  ('Champions'::text, 'CH-15'::text, 'Formalizar o pedido por e-mail'::text, 2, 2, 1, 2, 0, false, false, true, 'pessoa'::text, 480, 'CH-15'::text, 'Closer'::text, 4, 'sim'::text),
  ('Champions'::text, 'CH-19'::text, 'Pos-venda: confirmar entrega e pedir avaliacao'::text, 0, 0, 1, 0, 0, false, false, true, 'pessoa'::text, 480, 'CH-19'::text, 'Closer'::text, 1, 'nao'::text),
  ('Champions'::text, 'CH-20'::text, 'Tratar avaliacao baixa do cliente'::text, 0, 1, 2, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'CH-20'::text, 'Closer e Coord. Comercial'::text, 1, 'nao'::text),
  ('Champions'::text, 'CH-21'::text, 'Decidir pedido de cancelamento'::text, 1, 2, 1, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'CH-21'::text, 'Coord. Comercial'::text, 2, 'nao'::text),
  ('Champions'::text, 'CH-22'::text, 'Aprovar primeira peca (lado comercial)'::text, 2, 2, 2, 2, 2, false, false, true, 'pessoa'::text, 240, 'CH-22'::text, 'Closer'::text, 3, 'sim'::text),
  ('Champions'::text, 'CH-23'::text, 'Revisar layout e enviar ao cliente'::text, 1, 1, 2, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'CH-23'::text, 'Closer'::text, 2, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Gifts'::text, 'GI-02'::text, 'Aprovar desconto acima da alada'::text, 0, 1, 2, 1, 0, false, false, true, 'pessoa'::text, 120, 'GI-02'::text, 'Coord. Comercial'::text, 2, 'nao'::text),
  ('Gifts'::text, 'GI-06'::text, 'Conferir o PDF da proposta'::text, 0, 1, 2, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'GI-06'::text, 'Closer'::text, 2, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Design'::text, 'DS-01'::text, 'Criar layout/mockup do produto'::text, 1, 1, 2, 1, 0, false, false, true, 'pessoa'::text, 480, 'DS-01'::text, 'Designer'::text, 2, 'sim'::text),
  ('Design'::text, 'DS-02'::text, 'Distribuir a fila de criacao'::text, 0, 1, 1, 2, 0, false, false, true, 'pessoa'::text, 240, 'DS-02'::text, 'Coord. de Criacao'::text, 1, 'nao'::text),
  ('Design'::text, 'DS-04'::text, 'Revisao tecnica do layout'::text, 1, 1, 1, 1, 1, false, false, true, 'pessoa'::text, 120, 'DS-04'::text, 'Coord. de Criacao'::text, 2, 'nao'::text),
  ('Design'::text, 'DS-07'::text, 'Fechar a O.S. do item'::text, 2, 2, 1, 2, 2, false, false, true, 'pessoa'::text, 480, 'DS-07'::text, 'Coord. de Arte-Final / arte-finalista'::text, 3, 'sim'::text),
  ('Design'::text, 'DS-07b'::text, 'Aprovar primeira peca (lado tecnico)'::text, 2, 2, 2, 2, 2, false, false, true, 'pessoa'::text, 240, 'DS-07b'::text, 'Coord. de Criacao'::text, 3, 'sim'::text),
  ('Design'::text, 'DS-09'::text, 'Executar a arte-final'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DS-09'::text, 'Arte-finalista'::text, 0, 'nao'::text),
  ('Design'::text, 'DS-10'::text, 'Aprovar a ficha da O.S. (fabricado)'::text, 2, 2, 0, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'DS-10'::text, 'Coord. de Compras'::text, 2, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Supply'::text, 'SU-01'::text, 'Cotar e comprar o item'::text, 2, 2, 0, 2, 1, false, false, true, 'pessoa'::text, 480, 'SU-01'::text, 'Analista de Compras'::text, 3, 'sim'::text),
  ('Supply'::text, 'SU-03'::text, 'Escolher fornecedor e emitir a ordem de compra'::text, 2, 2, 0, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'SU-03'::text, 'Analista / Coord. de Compras'::text, 3, 'nao'::text),
  ('Supply'::text, 'SU-05'::text, 'Enviar comprovante ao fornecedor'::text, 2, 1, 0, 1, 0, false, false, true, 'pessoa'::text, 240, 'SU-05'::text, 'Comprador da ordem'::text, 3, 'sim'::text),
  ('Supply'::text, 'SU-06'::text, 'Cobrar fornecedor atrasado'::text, 2, 1, 1, 2, 0, false, false, true, 'pessoa'::text, NULL::integer, 'SU-06'::text, 'Comprador'::text, 3, 'sim'::text),
  ('Supply'::text, 'SU-09'::text, 'Comunicar a ocorrencia ao fornecedor'::text, 2, 2, 1, 1, 1, false, false, true, 'pessoa'::text, 240, 'SU-09'::text, 'Comprador da ordem'::text, 3, 'nao'::text),
  ('Supply'::text, 'SU-10'::text, 'Tratar pedido de cancelamento da compra'::text, 1, 2, 0, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'SU-10'::text, 'Coord. de Compras'::text, 3, 'nao'::text),
  ('Supply'::text, 'SU-11'::text, 'Liberar a compra do fabricado'::text, 2, 2, 0, 2, 1, false, false, true, 'pessoa'::text, 480, 'SU-11'::text, 'Analista de Compras'::text, 3, 'sim'::text),
  ('Supply'::text, 'SU-12'::text, 'Repor pecas (perda na gravacao)'::text, 2, 2, 1, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'SU-12'::text, 'Compras'::text, 4, 'sim'::text),
  ('Supply'::text, 'SU-13'::text, 'Tratar ocorrencia aberta na triagem'::text, 2, 2, 1, 1, 1, false, false, true, 'pessoa'::text, NULL::integer, 'SU-13'::text, 'Compras e Estoque'::text, 3, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Fast'::text, 'FG-01'::text, 'Aceitar ou devolver a O.S.'::text, 2, 1, 0, 2, 0, false, false, true, 'pessoa'::text, 240, 'FG-01'::text, 'Coord. de Gravacao'::text, 1, 'nao'::text),
  ('Fast'::text, 'FG-03'::text, 'Agendar a gravacao'::text, 2, 1, 0, 2, 0, false, false, true, 'pessoa'::text, 480, 'FG-03'::text, 'Coord. de Gravacao'::text, 2, 'sim'::text),
  ('Fast'::text, 'FG-04'::text, 'Fazer e registrar a primeira peca com foto'::text, 2, 2, 2, 2, 2, false, false, true, 'pessoa'::text, NULL::integer, 'FG-04'::text, 'Tecnico de gravacao'::text, 4, 'sim'::text),
  ('Fast'::text, 'FG-05'::text, 'Registrar perdas'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'FG-05'::text, 'Tecnico de gravacao'::text, 2, 'nao'::text),
  ('Fast'::text, 'FG-07'::text, 'Concluir a gravacao ate o fim previsto'::text, 2, 2, 1, 1, 2, false, false, true, 'time'::text, NULL::integer, 'FG-07'::text, 'Lider / tecnico'::text, 3, 'sim'::text),
  ('Fast'::text, 'FG-08'::text, 'Manusear, embalar e montar kit'::text, 2, 1, 1, 1, 1, false, false, true, 'time'::text, 480, 'FG-08'::text, 'Manuseio'::text, 2, 'sim'::text),
  ('Fast'::text, 'FG-09'::text, 'Checklist de embalagem'::text, 0, 0, 0, 0, 0, false, false, true, 'time'::text, NULL::integer, 'FG-09'::text, 'Embalador'::text, 0, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Estoki'::text, 'ES-01'::text, 'Receber e conferir os volumes da compra'::text, 1, 2, 0, 2, 1, false, false, true, 'pessoa'::text, 240, 'ES-01'::text, 'Expedicao - Entrada'::text, 2, 'sim'::text),
  ('Estoki'::text, 'ES-02'::text, 'Bipar os volumes'::text, 0, 0, 0, 0, 0, false, false, true, 'time'::text, NULL::integer, 'ES-02'::text, 'Ajudante de carga e descarga'::text, 0, 'nao'::text),
  ('Estoki'::text, 'ES-04'::text, 'Triar e fazer o controle de qualidade do lote'::text, 2, 2, 1, 2, 1, false, false, true, 'time'::text, 480, 'ES-04'::text, 'Estoque e Triagem'::text, 3, 'sim'::text),
  ('Estoki'::text, 'ES-06'::text, 'Amostragem na triagem'::text, 0, 0, 0, 0, 0, false, false, true, 'time'::text, NULL::integer, 'ES-06'::text, 'Especialista de Triagem'::text, 0, 'nao'::text),
  ('Estoki'::text, 'ES-09'::text, 'Decidir troca ou conserto das reprovadas'::text, 2, 2, 1, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'ES-09'::text, 'Coord. de Compras'::text, 3, 'nao'::text),
  ('Estoki'::text, 'ES-10'::text, 'Conferir pedido completo e separar volumes'::text, 2, 1, 2, 1, 1, false, false, true, 'pessoa'::text, 1440, 'ES-10'::text, 'Expedicao - Saida'::text, 3, 'sim'::text),
  ('Estoki'::text, 'ES-11'::text, 'Recontar quando a contagem nao bate'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'ES-11'::text, 'Expedicao - Saida'::text, 0, 'nao'::text),
  ('Estoki'::text, 'ES-13'::text, 'Despachar o pedido'::text, 2, 1, 2, 1, 2, false, false, true, 'pessoa'::text, NULL::integer, 'ES-13'::text, 'Expedicao - Saida'::text, 4, 'sim'::text),
  ('Estoki'::text, 'ES-15'::text, 'Bipe na coleta'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'ES-15'::text, 'Expedicao - Saida'::text, 0, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Logistica'::text, 'LO-01'::text, 'Definir a data-limite de despacho'::text, 2, 0, 1, 2, 0, false, false, true, 'pessoa'::text, 480, 'LO-01'::text, 'Logistica'::text, 3, 'nao'::text),
  ('Logistica'::text, 'LO-02'::text, 'Planejar a coleta (modal)'::text, 2, 1, 0, 2, 0, false, false, true, 'pessoa'::text, 240, 'LO-02'::text, 'Logistica'::text, 2, 'sim'::text),
  ('Logistica'::text, 'LO-03'::text, 'Programar a expedicao (frete, coleta, romaneio)'::text, 2, 1, 2, 1, 0, false, false, true, 'pessoa'::text, 1440, 'LO-03'::text, 'Logistica'::text, 3, 'nao'::text),
  ('Logistica'::text, 'LO-05'::text, 'Escolher transporte quando nenhuma opcao atende'::text, 2, 2, 2, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'LO-05'::text, 'Logistica'::text, 3, 'sim'::text),
  ('Logistica'::text, 'LO-07'::text, 'Conferir volumes na coleta'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'LO-07'::text, 'Logistica / motorista'::text, 0, 'nao'::text),
  ('Logistica'::text, 'LO-08'::text, 'Tratar entrega atrasada em transito'::text, 2, 1, 2, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'LO-08'::text, 'Logistica'::text, 4, 'sim'::text),
  ('Logistica'::text, 'LO-10'::text, 'Tratar fatura de frete diferente da cotacao'::text, 0, 1, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'LO-10'::text, 'Logistica'::text, 1, 'nao'::text),
  ('Logistica'::text, 'LO-11'::text, 'Contratar e acompanhar o transporte'::text, 2, 1, 2, 1, 1, false, false, true, 'pessoa'::text, NULL::integer, 'LO-11'::text, 'Logistica'::text, 4, 'sim'::text),
  ('Logistica'::text, 'LA-03'::text, 'Tratar corrida parada ou fora de rota'::text, 2, 1, 1, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'LA-03'::text, 'Logistica'::text, 4, 'sim'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Finance'::text, 'FI-02'::text, 'Pagar fornecedor (parcela da compra)'::text, 2, 2, 0, 2, 2, false, false, true, 'pessoa'::text, 120, 'FI-02'::text, 'Contas a Pagar'::text, 3, 'sim'::text),
  ('Finance'::text, 'FI-03'::text, 'Validar chave PIX por videochamada'::text, 1, 2, 0, 1, 2, false, false, true, 'pessoa'::text, NULL::integer, 'FI-03'::text, 'A confirmar'::text, 3, 'sim'::text),
  ('Finance'::text, 'FI-04'::text, 'Aprovar pagamento fora da alada de quem pediu'::text, 2, 2, 0, 2, 2, false, false, true, 'pessoa'::text, 120, 'FI-04'::text, 'Analista / Diretora Financeira'::text, 3, 'nao'::text),
  ('Finance'::text, 'FI-05'::text, 'Mover para Pagar'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'FI-05'::text, 'Alada'::text, 0, 'nao'::text),
  ('Finance'::text, 'FI-07'::text, 'Tratar pagamento nao realizado'::text, 2, 2, 0, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'FI-07'::text, 'Analista Financeiro'::text, 3, 'sim'::text),
  ('Finance'::text, 'FI-10'::text, 'Pagar frete, comissao, vale ou reembolso'::text, 1, 1, 0, 1, 2, false, false, true, 'pessoa'::text, NULL::integer, 'FI-10'::text, 'Contas a Pagar'::text, 2, 'nao'::text),
  ('Finance'::text, 'FI-22'::text, 'Pagar o saldo do fabricado'::text, 1, 2, 0, 1, 2, false, false, true, 'pessoa'::text, NULL::integer, 'FI-22'::text, 'Contas a Pagar'::text, 3, 'sim'::text),
  ('Finance'::text, 'FI-23'::text, 'Pagar boleto vencendo'::text, 0, 1, 0, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'FI-23'::text, 'A confirmar'::text, 1, 'nao'::text),
  ('Finance'::text, 'FI-11'::text, 'Analisar credito do cliente'::text, 1, 2, 1, 2, 1, false, false, true, 'pessoa'::text, 120, 'FI-11'::text, 'Analista de credito'::text, 3, 'sim'::text),
  ('Finance'::text, 'FI-12'::text, 'Emitir boleto, cobrar o sinal e lancar os titulos'::text, 2, 2, 0, 2, 0, false, false, true, 'pessoa'::text, 480, 'FI-12'::text, 'Contas a Receber'::text, 2, 'nao'::text),
  ('Finance'::text, 'FI-13'::text, 'Cobrar boleto (regua de vencimento)'::text, 0, 2, 1, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'FI-13'::text, 'Contas a Receber + vendedor'::text, 1, 'sim'::text),
  ('Finance'::text, 'FI-14'::text, 'Cobranca de inadimplente'::text, 0, 2, 1, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'FI-14'::text, 'Contas a Receber'::text, 1, 'nao'::text),
  ('Finance'::text, 'FI-16'::text, 'Faturar e emitir a nota do pedido'::text, 2, 2, 2, 2, 2, false, false, true, 'pessoa'::text, 480, 'FI-16'::text, 'Faturamento'::text, 4, 'sim'::text),
  ('Finance'::text, 'FI-17'::text, 'Corrigir falha na validacao da nota'::text, 2, 1, 1, 2, 1, false, false, true, 'pessoa'::text, NULL::integer, 'FI-17'::text, 'Faturamento'::text, 4, 'nao'::text),
  ('Finance'::text, 'FI-18'::text, 'Clique de emissao'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'FI-18'::text, 'Faturamento'::text, 0, 'nao'::text),
  ('Finance'::text, 'FI-19'::text, 'Agir no alerta das 20 h (nota ainda cancelavel)'::text, 0, 2, 1, 0, 2, false, false, true, 'pessoa'::text, NULL::integer, 'FI-19'::text, 'Faturamento'::text, 2, 'nao'::text),
  ('Finance'::text, 'FI-20'::text, 'Enviar nota de venda e boleto ao cliente'::text, 0, 1, 1, 0, 0, false, false, true, 'pessoa'::text, 480, 'FI-20'::text, 'Faturamento e Contas a Receber'::text, 1, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Singu'::text, 'SI-04'::text, 'Decidir a homologacao do fornecedor'::text, 1, 2, 0, 1, 1, false, false, true, 'pessoa'::text, NULL::integer, 'SI-04'::text, 'Coord. de Compras ou Direcao'::text, 2, 'sim'::text),
  ('Singu'::text, 'SI-05'::text, 'Video na troca de chave PIX'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'SI-05'::text, 'A confirmar'::text, 0, 'nao'::text),
  ('Singu'::text, 'SI-07'::text, 'Proteger cliente da carteira'::text, 0, 2, 1, 0, 1, false, false, true, 'pessoa'::text, NULL::integer, 'SI-07'::text, 'Closer'::text, 2, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Administrativo'::text, 'DP-01'::text, 'Aprovar solicitacao de vaga'::text, 0, 1, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-01'::text, 'Chefe da area - Direcao'::text, 1, 'nao'::text),
  ('Administrativo'::text, 'DP-02'::text, 'Cumprir cada etapa da admissao'::text, 0, 1, 0, 1, 1, false, false, true, 'pessoa'::text, NULL::integer, 'DP-02'::text, 'DP / TI / estoque'::text, 1, 'sim'::text),
  ('Administrativo'::text, 'DP-03'::text, 'Criar acessos do novo colaborador'::text, 0, 0, 0, 2, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-03'::text, 'TI'::text, 1, 'nao'::text),
  ('Administrativo'::text, 'DP-04'::text, 'Confirmar a revogacao de acessos'::text, 0, 2, 2, 0, 2, false, false, true, 'pessoa'::text, NULL::integer, 'DP-04'::text, 'TI'::text, 3, 'nao'::text),
  ('Administrativo'::text, 'DP-05'::text, 'Aprovar ferias ou ausencia'::text, 0, 0, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-05'::text, 'Chefe, RH e Direcao'::text, 0, 'nao'::text),
  ('Administrativo'::text, 'DP-06'::text, 'Aprovar e pagar o vale'::text, 0, 1, 0, 1, 1, false, false, true, 'pessoa'::text, NULL::integer, 'DP-06'::text, 'Financeiro'::text, 1, 'nao'::text),
  ('Administrativo'::text, 'DP-08'::text, 'Fazer a avaliacao de experiencia'::text, 0, 1, 0, 0, 2, false, false, true, 'pessoa'::text, NULL::integer, 'DP-08'::text, 'A confirmar'::text, 2, 'nao'::text),
  ('Administrativo'::text, 'DP-09'::text, 'Montar/atualizar as trilhas de integracao'::text, 0, 0, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-09'::text, 'RH'::text, 0, 'nao'::text),
  ('Administrativo'::text, 'DP-10'::text, 'Entregar EPI pedido'::text, 0, 1, 0, 1, 1, false, false, true, 'pessoa'::text, NULL::integer, 'DP-10'::text, 'Estoque'::text, 2, 'sim'::text),
  ('Administrativo'::text, 'DP-11'::text, 'Validar atestado e ajustar o ponto'::text, 0, 1, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-11'::text, 'A confirmar'::text, 1, 'nao'::text),
  ('Administrativo'::text, 'DP-12'::text, 'Pedir os pagamentos da folha ao Financeiro'::text, 0, 2, 0, 1, 2, false, false, true, 'pessoa'::text, NULL::integer, 'DP-12'::text, 'DP'::text, 3, 'nao'::text),
  ('Administrativo'::text, 'DP-13'::text, 'Autorizar emprestimo (3 autorizacoes)'::text, 0, 1, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-13'::text, 'Coordenador, RH, gestor'::text, 0, 'nao'::text),
  ('Administrativo'::text, 'DP-14'::text, 'Abrir a admissao do contratado'::text, 0, 0, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'DP-14'::text, 'A confirmar'::text, 0, 'nao'::text),
  ('Administrativo'::text, 'TI-01'::text, 'Rotina de backup'::text, 0, 2, 1, 1, 2, false, false, true, 'pessoa'::text, NULL::integer, 'TI-01'::text, 'TI'::text, 4, 'nao'::text),
  ('Administrativo'::text, 'TI-02'::text, 'Renovar licenca/assinatura vencendo'::text, 0, 1, 0, 2, 0, false, false, true, 'pessoa'::text, NULL::integer, 'TI-02'::text, 'A confirmar'::text, 1, 'nao'::text),
  ('Administrativo'::text, 'LC-01'::text, 'Limpeza do dia'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'LC-01'::text, 'Limpeza e Conservacao'::text, 0, 'nao'::text),
  ('Administrativo'::text, 'LC-02'::text, 'Compra interna (da solicitacao a retirada)'::text, 0, 0, 0, 1, 0, false, false, true, 'pessoa'::text, NULL::integer, 'LC-02'::text, 'A confirmar'::text, 0, 'sim'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Zapp'::text, 'ZA-03'::text, 'Promessa da conversa vira tarefa'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'ZA-03'::text, 'Quem recebe'::text, 1, 'nao'::text),
  ('Zapp'::text, 'ZA-04'::text, 'Pode fechar no WhatsApp'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'ZA-04'::text, 'Vendedor'::text, 0, 'nao'::text),
  ('Zapp'::text, 'ZA-05'::text, 'Conversa parada encerrada'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'ZA-05'::text, 'Atendente'::text, 0, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.*
FROM (VALUES
  ('Transversal'::text, 'X-01'::text, 'Definir responsavel para papel sem ocupante'::text, 2, 0, 0, 2, 0, false, false, true, 'pessoa'::text, 240, 'X-01'::text, 'Coordenador do time'::text, 2, 'sim'::text),
  ('Transversal'::text, 'X-02'::text, 'Tratar robo parado'::text, 2, 1, 0, 2, 0, false, false, true, 'pessoa'::text, 240, 'X-02'::text, 'Coordenador do time'::text, 2, 'parcial'::text),
  ('Transversal'::text, 'X-04'::text, 'Tarefa pedida por outro sistema'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'X-04'::text, 'Quem recebe'::text, 0, 'nao'::text),
  ('Transversal'::text, 'X-05'::text, 'Tarefa filha replicada para outro time'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'X-05'::text, 'Quem recebe'::text, 0, 'sim'::text),
  ('Transversal'::text, 'X-06'::text, 'Tarefa avulsa atribuida'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'X-06'::text, 'Quem recebe'::text, 0, 'nao'::text),
  ('Transversal'::text, 'X-07'::text, 'Tarefa recorrente do cargo'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'X-07'::text, 'O cargo'::text, 0, 'nao'::text),
  ('Transversal'::text, 'X-08'::text, 'Desbloquear trava de negocio'::text, 0, 0, 0, 0, 0, false, false, true, 'pessoa'::text, NULL::integer, 'X-08'::text, 'Quem resolve'::text, 0, 'nao'::text)
) AS v (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa p WHERE p.codigo = v.codigo);


ALTER TABLE public.pesos_tarefa ENABLE TRIGGER pesos_tarefa_guarda;

-- A lista da tela passa a mostrar codigo, cargo, dano tipico e causa externa.
-- A versao anterior devolvia peso e valor como smallint; mudar o tipo de retorno
-- exige apagar a funcao antes de recriar (create or replace nao aceita).
DROP FUNCTION IF EXISTS public.listar_pesos_tarefa(text);
CREATE OR REPLACE FUNCTION public.listar_pesos_tarefa(p_sistema text DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  sistema text,
  tipo text,
  rotulo text,
  nota_data smallint,
  nota_dinheiro smallint,
  nota_cliente smallint,
  nota_cascata smallint,
  nota_irreversivel smallint,
  conta_na_mae boolean,
  ajuste_resposta_rapida boolean,
  pontua_por text,
  prazo_minutos integer,
  peso integer,
  valor_pontos integer,
  vigente_de timestamptz,
  codigo text,
  cargo text,
  dano_tipico smallint,
  causa_externa text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT p.id, p.sistema, p.tipo, p.rotulo, p.nota_data, p.nota_dinheiro, p.nota_cliente,
         p.nota_cascata, p.nota_irreversivel, p.conta_na_mae, p.ajuste_resposta_rapida,
         p.pontua_por, p.prazo_minutos, public.peso_do_caso(p),
         public.peso_do_caso(p) * 10, p.vigente_de,
         p.codigo, p.cargo, p.dano_tipico, p.causa_externa
  FROM public.pesos_tarefa p
  WHERE p_sistema IS NULL OR p.sistema = p_sistema
  ORDER BY p.sistema, public.peso_do_caso(p) DESC NULLS LAST, p.tipo;
$fn$;

REVOKE ALL ON FUNCTION public.listar_pesos_tarefa(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_pesos_tarefa(text) TO authenticated;

-- Bonus da entrega (2.4): entra o "cobriu colega ausente" (+25%) e o teto de +100%.
-- A versao de 5 argumentos tem valores padrao, entao criar a de 6 com o 6o tambem
-- padrao deixaria a chamada bonus_da_entrega(40) ambigua: a de 5 sai primeiro.
DROP FUNCTION IF EXISTS public.bonus_da_entrega(integer, boolean, boolean, integer, boolean);
CREATE OR REPLACE FUNCTION public.bonus_da_entrega(
  p_peso integer,
  p_usou_ate_metade_do_prazo boolean DEFAULT false,
  p_aceita_antecipacao boolean DEFAULT true,
  p_sequencia integer DEFAULT 0,
  p_tarefa_critica_salva boolean DEFAULT false,
  p_cobriu_colega boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $fn$
  WITH base AS (
    SELECT (GREATEST(0, LEAST(5, COALESCE(p_peso, 0))) * 10)::numeric AS valor
  ), partes AS (
    SELECT valor,
           CASE WHEN COALESCE(p_usou_ate_metade_do_prazo, false)
                 AND COALESCE(p_aceita_antecipacao, true)
                THEN ROUND(valor * 0.20) ELSE 0 END AS antecipacao,
           CASE WHEN COALESCE(p_sequencia, 0) >= 30 THEN ROUND(valor * 0.20)
                WHEN COALESCE(p_sequencia, 0) >= 10 THEN ROUND(valor * 0.10)
                ELSE 0 END AS sequencia,
           CASE WHEN COALESCE(p_tarefa_critica_salva, false)
                THEN ROUND(valor * 0.50) ELSE 0 END AS critica,
           CASE WHEN COALESCE(p_cobriu_colega, false)
                THEN ROUND(valor * 0.25) ELSE 0 END AS colega
    FROM base
  ), soma AS (
    SELECT valor, antecipacao, sequencia, critica, colega,
           antecipacao + sequencia + critica + colega AS pedido
    FROM partes
  )
  SELECT jsonb_build_object(
    'valor_pontos', valor::integer,
    -- Nao valem para travas e conferencia: a tela passa p_aceita_antecipacao=false.
    'bonus_antecipacao', antecipacao::integer,
    'bonus_sequencia', sequencia::integer,
    'bonus_critica_salva', critica::integer,
    'bonus_cobriu_colega', colega::integer,
    'bonus_bruto', pedido::integer,
    -- Soma dos bonus limitada a +100% do valor da tarefa (2.4).
    'bonus_aplicado', LEAST(pedido, valor)::integer,
    'bonus_cortado_pelo_teto', GREATEST(0, pedido - valor)::integer,
    'total', (valor + LEAST(pedido, valor))::integer
  )
  FROM soma;
$fn$;

COMMENT ON FUNCTION public.bonus_da_entrega(integer, boolean, boolean, integer, boolean, boolean) IS
  'E456: bonus da entrega no prazo (ESPEC-PESO 2.4). Antecipado +20%, sequencia +10%/+20%, critica salva +50%, cobriu colega +25%; soma limitada a +100% da tarefa.';

-- Estorno quando a tarefa reabre (2.7): o ganho e os bonus da conclusao voltam
-- como lancamento novo ligado ao original. Nada e apagado nem alterado.
CREATE OR REPLACE FUNCTION public.estornar_ganho_da_tarefa(
  p_user_id uuid,
  p_tipo text,
  p_motivo text
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_origem uuid;
  v_valor integer;
  v_novo uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para estornar ganho' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_role(v_uid, 'admin') AND NOT public.has_role(v_uid, 'manager') THEN
    RAISE EXCEPTION 'somente admin ou gestor estorna ganho de tarefa' USING ERRCODE = '42501';
  END IF;
  IF btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'o estorno exige motivo escrito' USING ERRCODE = '22023';
  END IF;

  SELECT id, pontos INTO v_origem, v_valor
  FROM public.extrato_pontos
  WHERE user_id = p_user_id
    AND tipo = p_tipo
    AND pontos > 0
    AND NOT EXISTS (SELECT 1 FROM public.extrato_pontos e2 WHERE e2.estorna_id = extrato_pontos.id)
  ORDER BY criado_em DESC
  LIMIT 1;

  IF v_origem IS NULL THEN
    RETURN jsonb_build_object('estornado', false, 'motivo', 'nenhum ganho sem estorno para este tipo');
  END IF;

  INSERT INTO public.extrato_pontos (user_id, tipo, pontos, estorna_id, vale_de_verdade, explicacao)
  VALUES (p_user_id, 'estorno_ganho', -v_valor, v_origem, false,
          'Tarefa reaberta: estorno do ganho de ' || p_tipo || '. Motivo: ' || btrim(p_motivo))
  RETURNING id INTO v_novo;

  RETURN jsonb_build_object(
    'estornado', true, 'lancamento_id', v_novo,
    'origem_id', v_origem, 'pontos', -v_valor);
END;
$fn$;

-- A versao nova e a que vale: visitante sem login nao executa, somente usuario logado.
REVOKE ALL ON FUNCTION public.bonus_da_entrega(integer, boolean, boolean, integer, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bonus_da_entrega(integer, boolean, boolean, integer, boolean, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.estornar_ganho_da_tarefa(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.estornar_ganho_da_tarefa(uuid, text, text) TO authenticated;
