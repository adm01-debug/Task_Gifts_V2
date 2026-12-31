-- Provas da 20261304091100 (E456, 2a parte): os pesos de dano corrigidos, o bonus com
-- teto e o estorno. A ordem reproduz a producao: entra a carga da 20261304090000 como
-- ela esta aplicada hoje (trava de dano ate 4 e os 88 pesos errados) e depois a mudanca
-- nova. Sai por RAISE NOTICE e nao muda dado fora do banco de ensaio.
-- Uso: sudo scripts/db-tests/rodar.sh supabase/migrations/20261304091100_pesos_corrigidos_bonus_e_estorno.sql \
--        scripts/db-tests/e456-pesos-corrigidos-bonus-estorno.sql esquema-e456-pesos.sql

BEGIN;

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
  'E456: dano usual quando a tarefa atrasa (0 a 5; 5 = pagou, emitiu nota, gravou ou despachou), sugestao no dossie do atraso.';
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

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Champions', 'CH-01', 'Distribuir lead', 0, 1, 2, 1, 1, false, false, true, 'pessoa', 60, 'CH-01', 'Coord. Comercial', 3, 'parcial'),
  ('Champions', 'CH-02', 'Primeiro contato com a empresa', 0, 1, 2, 0, 1, false, false, true, 'pessoa', 60, 'CH-02', 'Closer / SDR', 3, 'parcial'),
  ('Champions', 'CH-03', 'Marcar lead qualificado ou descartado', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'CH-03', 'Closer / SDR', 1, 'nao'),
  ('Champions', 'CH-07', 'Montar orcamento', 0, 1, 2, 0, 1, false, false, true, 'pessoa', NULL, 'CH-07', 'Closer', 3, 'sim'),
  ('Champions', 'CH-08', 'Follow-up do orcamento', 0, 1, 1, 0, 0, false, false, true, 'pessoa', NULL, 'CH-08', 'Closer', 2, 'sim'),
  ('Champions', 'CH-09', 'Retomar negociacao parada', 0, 1, 1, 0, 0, false, false, true, 'pessoa', 4320, 'CH-09', 'Closer', 2, 'nao'),
  ('Champions', 'CH-12', 'Completar dados de faturamento e entrega', 1, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'CH-12', 'Closer', 3, 'sim'),
  ('Champions', 'CH-14', 'Credito reprovado: negociar pagamento antecipado', 1, 2, 1, 1, 0, false, false, true, 'pessoa', 240, 'CH-14', 'Closer', 3, 'sim'),
  ('Champions', 'CH-15', 'Formalizar o pedido por e-mail', 2, 2, 1, 2, 0, false, false, true, 'pessoa', 480, 'CH-15', 'Closer', 4, 'sim'),
  ('Champions', 'CH-19', 'Pos-venda: confirmar entrega e pedir avaliacao', 0, 0, 1, 0, 0, false, false, true, 'pessoa', 480, 'CH-19', 'Closer', 1, 'nao'),
  ('Champions', 'CH-20', 'Tratar avaliacao baixa do cliente', 0, 1, 2, 0, 1, false, false, true, 'pessoa', NULL, 'CH-20', 'Closer e Coord. Comercial', 3, 'nao'),
  ('Champions', 'CH-21', 'Decidir pedido de cancelamento', 1, 2, 1, 2, 1, false, false, true, 'pessoa', NULL, 'CH-21', 'Coord. Comercial', 4, 'nao'),
  ('Champions', 'CH-22', 'Aprovar primeira peca (lado comercial)', 2, 2, 2, 2, 2, false, false, true, 'pessoa', 240, 'CH-22', 'Closer', 5, 'sim'),
  ('Champions', 'CH-23', 'Revisar layout e enviar ao cliente', 1, 1, 2, 1, 0, false, false, true, 'pessoa', NULL, 'CH-23', 'Closer', 3, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Gifts', 'GI-02', 'Aprovar desconto acima da alada', 0, 1, 2, 1, 0, false, false, true, 'pessoa', 120, 'GI-02', 'Coord. Comercial', 3, 'nao'),
  ('Gifts', 'GI-06', 'Conferir o PDF da proposta', 0, 1, 2, 0, 1, false, false, true, 'pessoa', NULL, 'GI-06', 'Closer', 3, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Design', 'DS-01', 'Criar layout/mockup do produto', 1, 1, 2, 1, 0, false, false, true, 'pessoa', 480, 'DS-01', 'Designer', 3, 'sim'),
  ('Design', 'DS-02', 'Distribuir a fila de criacao', 0, 1, 1, 2, 0, false, false, true, 'pessoa', 240, 'DS-02', 'Coord. de Criacao', 3, 'nao'),
  ('Design', 'DS-04', 'Revisao tecnica do layout', 1, 1, 1, 1, 1, false, false, true, 'pessoa', 120, 'DS-04', 'Coord. de Criacao', 3, 'nao'),
  ('Design', 'DS-07', 'Fechar a O.S. do item', 2, 2, 1, 2, 2, false, false, true, 'pessoa', 480, 'DS-07', 'Coord. de Arte-Final / arte-finalista', 5, 'sim'),
  ('Design', 'DS-07b', 'Aprovar primeira peca (lado tecnico)', 2, 2, 2, 2, 2, false, false, true, 'pessoa', 240, 'DS-07b', 'Coord. de Criacao', 5, 'sim'),
  ('Design', 'DS-09', 'Executar a arte-final', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'DS-09', 'Arte-finalista', 1, 'nao'),
  ('Design', 'DS-10', 'Aprovar a ficha da O.S. (fabricado)', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'DS-10', 'Coord. de Compras', 4, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Supply', 'SU-01', 'Cotar e comprar o item', 2, 2, 0, 2, 1, false, false, true, 'pessoa', 480, 'SU-01', 'Analista de Compras', 4, 'sim'),
  ('Supply', 'SU-03', 'Escolher fornecedor e emitir a ordem de compra', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'SU-03', 'Analista / Coord. de Compras', 4, 'nao'),
  ('Supply', 'SU-05', 'Enviar comprovante ao fornecedor', 2, 1, 0, 1, 0, false, false, true, 'pessoa', 240, 'SU-05', 'Comprador da ordem', 3, 'sim'),
  ('Supply', 'SU-06', 'Cobrar fornecedor atrasado', 2, 1, 1, 2, 0, false, false, true, 'pessoa', NULL, 'SU-06', 'Comprador', 4, 'sim'),
  ('Supply', 'SU-09', 'Comunicar a ocorrencia ao fornecedor', 2, 2, 1, 1, 1, false, false, true, 'pessoa', 240, 'SU-09', 'Comprador da ordem', 4, 'nao'),
  ('Supply', 'SU-10', 'Tratar pedido de cancelamento da compra', 1, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'SU-10', 'Coord. de Compras', 4, 'nao'),
  ('Supply', 'SU-11', 'Liberar a compra do fabricado', 2, 2, 0, 2, 1, false, false, true, 'pessoa', 480, 'SU-11', 'Analista de Compras', 4, 'sim'),
  ('Supply', 'SU-12', 'Repor pecas (perda na gravacao)', 2, 2, 1, 2, 1, false, false, true, 'pessoa', NULL, 'SU-12', 'Compras', 5, 'sim'),
  ('Supply', 'SU-13', 'Tratar ocorrencia aberta na triagem', 2, 2, 1, 1, 1, false, false, true, 'pessoa', NULL, 'SU-13', 'Compras e Estoque', 4, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Fast', 'FG-01', 'Aceitar ou devolver a O.S.', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'FG-01', 'Coord. de Gravacao', 3, 'nao'),
  ('Fast', 'FG-03', 'Agendar a gravacao', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 480, 'FG-03', 'Coord. de Gravacao', 3, 'sim'),
  ('Fast', 'FG-04', 'Fazer e registrar a primeira peca com foto', 2, 2, 2, 2, 2, false, false, true, 'pessoa', NULL, 'FG-04', 'Tecnico de gravacao', 5, 'sim'),
  ('Fast', 'FG-05', 'Registrar perdas', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'FG-05', 'Tecnico de gravacao', 1, 'nao'),
  ('Fast', 'FG-07', 'Concluir a gravacao ate o fim previsto', 2, 2, 1, 1, 2, false, false, true, 'time', NULL, 'FG-07', 'Lider / tecnico', 5, 'sim'),
  ('Fast', 'FG-08', 'Manusear, embalar e montar kit', 2, 1, 1, 1, 1, false, false, true, 'time', 480, 'FG-08', 'Manuseio', 4, 'sim'),
  ('Fast', 'FG-09', 'Checklist de embalagem', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'FG-09', 'Embalador', 1, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Estoki', 'ES-01', 'Receber e conferir os volumes da compra', 1, 2, 0, 2, 1, false, false, true, 'pessoa', 240, 'ES-01', 'Expedicao - Entrada', 4, 'sim'),
  ('Estoki', 'ES-02', 'Bipar os volumes', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'ES-02', 'Ajudante de carga e descarga', 1, 'nao'),
  ('Estoki', 'ES-04', 'Triar e fazer o controle de qualidade do lote', 2, 2, 1, 2, 1, false, false, true, 'time', 480, 'ES-04', 'Estoque e Triagem', 5, 'sim'),
  ('Estoki', 'ES-06', 'Amostragem na triagem', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'ES-06', 'Especialista de Triagem', 1, 'nao'),
  ('Estoki', 'ES-09', 'Decidir troca ou conserto das reprovadas', 2, 2, 1, 2, 1, false, false, true, 'pessoa', NULL, 'ES-09', 'Coord. de Compras', 5, 'nao'),
  ('Estoki', 'ES-10', 'Conferir pedido completo e separar volumes', 2, 1, 2, 1, 1, false, false, true, 'pessoa', 1440, 'ES-10', 'Expedicao - Saida', 4, 'sim'),
  ('Estoki', 'ES-11', 'Recontar quando a contagem nao bate', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ES-11', 'Expedicao - Saida', 1, 'nao'),
  ('Estoki', 'ES-13', 'Despachar o pedido', 2, 1, 2, 1, 2, false, false, true, 'pessoa', NULL, 'ES-13', 'Expedicao - Saida', 5, 'sim'),
  ('Estoki', 'ES-15', 'Bipe na coleta', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ES-15', 'Expedicao - Saida', 1, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Logistica', 'LO-01', 'Definir a data-limite de despacho', 2, 0, 1, 2, 0, false, false, true, 'pessoa', 480, 'LO-01', 'Logistica', 3, 'nao'),
  ('Logistica', 'LO-02', 'Planejar a coleta (modal)', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'LO-02', 'Logistica', 3, 'sim'),
  ('Logistica', 'LO-03', 'Programar a expedicao (frete, coleta, romaneio)', 2, 1, 2, 1, 0, false, false, true, 'pessoa', 1440, 'LO-03', 'Logistica', 4, 'nao'),
  ('Logistica', 'LO-05', 'Escolher transporte quando nenhuma opcao atende', 2, 2, 2, 1, 0, false, false, true, 'pessoa', NULL, 'LO-05', 'Logistica', 4, 'sim'),
  ('Logistica', 'LO-07', 'Conferir volumes na coleta', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'LO-07', 'Logistica / motorista', 1, 'nao'),
  ('Logistica', 'LO-08', 'Tratar entrega atrasada em transito', 2, 1, 2, 0, 1, false, false, true, 'pessoa', NULL, 'LO-08', 'Logistica', 4, 'sim'),
  ('Logistica', 'LO-10', 'Tratar fatura de frete diferente da cotacao', 0, 1, 0, 1, 0, false, false, true, 'pessoa', NULL, 'LO-10', 'Logistica', 2, 'nao'),
  ('Logistica', 'LO-11', 'Contratar e acompanhar o transporte', 2, 1, 2, 1, 1, false, false, true, 'pessoa', NULL, 'LO-11', 'Logistica', 4, 'sim'),
  ('Logistica', 'LA-03', 'Tratar corrida parada ou fora de rota', 2, 1, 1, 0, 1, false, false, true, 'pessoa', NULL, 'LA-03', 'Logistica', 3, 'sim')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Finance', 'FI-02', 'Pagar fornecedor (parcela da compra)', 2, 2, 0, 2, 2, false, false, true, 'pessoa', 120, 'FI-02', 'Contas a Pagar', 5, 'sim'),
  ('Finance', 'FI-03', 'Validar chave PIX por videochamada', 1, 2, 0, 1, 2, false, false, true, 'pessoa', NULL, 'FI-03', 'A confirmar', 4, 'sim'),
  ('Finance', 'FI-04', 'Aprovar pagamento fora da alada de quem pediu', 2, 2, 0, 2, 2, false, false, true, 'pessoa', 120, 'FI-04', 'Analista / Diretora Financeira', 5, 'nao'),
  ('Finance', 'FI-05', 'Mover para Pagar', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'FI-05', 'Alada', 1, 'nao'),
  ('Finance', 'FI-07', 'Tratar pagamento nao realizado', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'FI-07', 'Analista Financeiro', 4, 'sim'),
  ('Finance', 'FI-10', 'Pagar frete, comissao, vale ou reembolso', 1, 1, 0, 1, 2, false, false, true, 'pessoa', NULL, 'FI-10', 'Contas a Pagar', 3, 'nao'),
  ('Finance', 'FI-22', 'Pagar o saldo do fabricado', 1, 2, 0, 1, 2, false, false, true, 'pessoa', NULL, 'FI-22', 'Contas a Pagar', 4, 'sim'),
  ('Finance', 'FI-23', 'Pagar boleto vencendo', 0, 1, 0, 0, 1, false, false, true, 'pessoa', NULL, 'FI-23', 'A confirmar', 2, 'nao'),
  ('Finance', 'FI-11', 'Analisar credito do cliente', 1, 2, 1, 2, 1, false, false, true, 'pessoa', 120, 'FI-11', 'Analista de credito', 4, 'sim'),
  ('Finance', 'FI-12', 'Emitir boleto, cobrar o sinal e lancar os titulos', 2, 2, 0, 2, 0, false, false, true, 'pessoa', 480, 'FI-12', 'Contas a Receber', 4, 'nao'),
  ('Finance', 'FI-13', 'Cobrar boleto (regua de vencimento)', 0, 2, 1, 0, 0, false, false, true, 'pessoa', NULL, 'FI-13', 'Contas a Receber + vendedor', 2, 'sim'),
  ('Finance', 'FI-14', 'Cobranca de inadimplente', 0, 2, 1, 0, 1, false, false, true, 'pessoa', NULL, 'FI-14', 'Contas a Receber', 3, 'nao'),
  ('Finance', 'FI-16', 'Faturar e emitir a nota do pedido', 2, 2, 2, 2, 2, false, false, true, 'pessoa', 480, 'FI-16', 'Faturamento', 5, 'sim'),
  ('Finance', 'FI-17', 'Corrigir falha na validacao da nota', 2, 1, 1, 2, 1, false, false, true, 'pessoa', NULL, 'FI-17', 'Faturamento', 4, 'nao'),
  ('Finance', 'FI-18', 'Clique de emissao', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'FI-18', 'Faturamento', 1, 'nao'),
  ('Finance', 'FI-19', 'Agir no alerta das 20 h (nota ainda cancelavel)', 0, 2, 1, 0, 2, false, false, true, 'pessoa', NULL, 'FI-19', 'Faturamento', 3, 'nao'),
  ('Finance', 'FI-20', 'Enviar nota de venda e boleto ao cliente', 0, 1, 1, 0, 0, false, false, true, 'pessoa', 480, 'FI-20', 'Faturamento e Contas a Receber', 2, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Singu', 'SI-04', 'Decidir a homologacao do fornecedor', 1, 2, 0, 1, 1, false, false, true, 'pessoa', NULL, 'SI-04', 'Coord. de Compras ou Direcao', 3, 'sim'),
  ('Singu', 'SI-05', 'Video na troca de chave PIX', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'SI-05', 'A confirmar', 1, 'nao'),
  ('Singu', 'SI-07', 'Proteger cliente da carteira', 0, 2, 1, 0, 1, false, false, true, 'pessoa', NULL, 'SI-07', 'Closer', 3, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Administrativo', 'DP-01', 'Aprovar solicitacao de vaga', 0, 1, 0, 1, 0, false, false, true, 'pessoa', NULL, 'DP-01', 'Chefe da area - Direcao', 2, 'nao'),
  ('Administrativo', 'DP-02', 'Cumprir cada etapa da admissao', 0, 1, 0, 1, 1, false, false, true, 'pessoa', NULL, 'DP-02', 'DP / TI / estoque', 2, 'sim'),
  ('Administrativo', 'DP-03', 'Criar acessos do novo colaborador', 0, 0, 0, 2, 0, false, false, true, 'pessoa', NULL, 'DP-03', 'TI', 2, 'nao'),
  ('Administrativo', 'DP-04', 'Confirmar a revogacao de acessos', 0, 2, 2, 0, 2, false, false, true, 'pessoa', NULL, 'DP-04', 'TI', 4, 'nao'),
  ('Administrativo', 'DP-05', 'Aprovar ferias ou ausencia', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'DP-05', 'Chefe, RH e Direcao', 1, 'nao'),
  ('Administrativo', 'DP-06', 'Aprovar e pagar o vale', 0, 1, 0, 1, 1, false, false, true, 'pessoa', NULL, 'DP-06', 'Financeiro', 2, 'nao'),
  ('Administrativo', 'DP-08', 'Fazer a avaliacao de experiencia', 0, 1, 0, 0, 2, false, false, true, 'pessoa', NULL, 'DP-08', 'A confirmar', 2, 'nao'),
  ('Administrativo', 'DP-09', 'Montar/atualizar as trilhas de integracao', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'DP-09', 'RH', 1, 'nao'),
  ('Administrativo', 'DP-10', 'Entregar EPI pedido', 0, 1, 0, 1, 1, false, false, true, 'pessoa', NULL, 'DP-10', 'Estoque', 2, 'sim'),
  ('Administrativo', 'DP-11', 'Validar atestado e ajustar o ponto', 0, 1, 0, 0, 0, false, false, true, 'pessoa', NULL, 'DP-11', 'A confirmar', 1, 'nao'),
  ('Administrativo', 'DP-12', 'Pedir os pagamentos da folha ao Financeiro', 0, 2, 0, 1, 2, false, false, true, 'pessoa', NULL, 'DP-12', 'DP', 3, 'nao'),
  ('Administrativo', 'DP-13', 'Autorizar emprestimo (3 autorizacoes)', 0, 1, 0, 0, 0, false, false, true, 'pessoa', NULL, 'DP-13', 'Coordenador, RH, gestor', 1, 'nao'),
  ('Administrativo', 'DP-14', 'Abrir a admissao do contratado', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'DP-14', 'A confirmar', 1, 'nao'),
  ('Administrativo', 'TI-01', 'Rotina de backup', 0, 2, 1, 1, 2, false, false, true, 'pessoa', NULL, 'TI-01', 'TI', 4, 'nao'),
  ('Administrativo', 'TI-02', 'Renovar licenca/assinatura vencendo', 0, 1, 0, 2, 0, false, false, true, 'pessoa', NULL, 'TI-02', 'A confirmar', 2, 'nao'),
  ('Administrativo', 'LC-01', 'Limpeza do dia', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'LC-01', 'Limpeza e Conservacao', 1, 'nao'),
  ('Administrativo', 'LC-02', 'Compra interna (da solicitacao a retirada)', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'LC-02', 'A confirmar', 1, 'sim')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Zapp', 'ZA-03', 'Promessa da conversa vira tarefa', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-03', 'Quem recebe', 1, 'nao'),
  ('Zapp', 'ZA-04', 'Pode fechar no WhatsApp', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-04', 'Vendedor', 1, 'nao'),
  ('Zapp', 'ZA-05', 'Conversa parada encerrada', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-05', 'Atendente', 1, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Transversal', 'X-01', 'Definir responsavel para papel sem ocupante', 2, 0, 0, 2, 0, false, false, true, 'pessoa', 240, 'X-01', 'Coordenador do time', 3, 'sim'),
  ('Transversal', 'X-02', 'Tratar robo parado', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'X-02', 'Coordenador do time', 3, 'parcial'),
  ('Transversal', 'X-04', 'Tarefa pedida por outro sistema', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-04', 'Quem recebe', 1, 'nao'),
  ('Transversal', 'X-05', 'Tarefa filha replicada para outro time', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-05', 'Quem recebe', 1, 'sim'),
  ('Transversal', 'X-06', 'Tarefa avulsa atribuida', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-06', 'Quem recebe', 1, 'nao'),
  ('Transversal', 'X-07', 'Tarefa recorrente do cargo', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-07', 'O cargo', 1, 'nao'),
  ('Transversal', 'X-08', 'Desbloquear trava de negocio', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-08', 'Quem resolve', 1, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Gifts', 'GI-02', 'Aprovar desconto acima da alada', 0, 1, 2, 1, 0, false, false, true, 'pessoa', 120, 'GI-02', 'Coord. Comercial', 3, 'nao'),
  ('Gifts', 'GI-06', 'Conferir o PDF da proposta', 0, 1, 2, 0, 1, false, false, true, 'pessoa', NULL, 'GI-06', 'Closer', 3, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Design', 'DS-01', 'Criar layout/mockup do produto', 1, 1, 2, 1, 0, false, false, true, 'pessoa', 480, 'DS-01', 'Designer', 3, 'sim'),
  ('Design', 'DS-02', 'Distribuir a fila de criacao', 0, 1, 1, 2, 0, false, false, true, 'pessoa', 240, 'DS-02', 'Coord. de Criacao', 3, 'nao'),
  ('Design', 'DS-04', 'Revisao tecnica do layout', 1, 1, 1, 1, 1, false, false, true, 'pessoa', 120, 'DS-04', 'Coord. de Criacao', 3, 'nao'),
  ('Design', 'DS-07', 'Fechar a O.S. do item', 2, 2, 1, 2, 2, false, false, true, 'pessoa', 480, 'DS-07', 'Coord. de Arte-Final / arte-finalista', 5, 'sim'),
  ('Design', 'DS-07b', 'Aprovar primeira peca (lado tecnico)', 2, 2, 2, 2, 2, false, false, true, 'pessoa', 240, 'DS-07b', 'Coord. de Criacao', 5, 'sim'),
  ('Design', 'DS-09', 'Executar a arte-final', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'DS-09', 'Arte-finalista', 1, 'nao'),
  ('Design', 'DS-10', 'Aprovar a ficha da O.S. (fabricado)', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'DS-10', 'Coord. de Compras', 4, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Supply', 'SU-01', 'Cotar e comprar o item', 2, 2, 0, 2, 1, false, false, true, 'pessoa', 480, 'SU-01', 'Analista de Compras', 4, 'sim'),
  ('Supply', 'SU-03', 'Escolher fornecedor e emitir a ordem de compra', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'SU-03', 'Analista / Coord. de Compras', 4, 'nao'),
  ('Supply', 'SU-05', 'Enviar comprovante ao fornecedor', 2, 1, 0, 1, 0, false, false, true, 'pessoa', 240, 'SU-05', 'Comprador da ordem', 3, 'sim'),
  ('Supply', 'SU-06', 'Cobrar fornecedor atrasado', 2, 1, 1, 2, 0, false, false, true, 'pessoa', NULL, 'SU-06', 'Comprador', 4, 'sim'),
  ('Supply', 'SU-09', 'Comunicar a ocorrencia ao fornecedor', 2, 2, 1, 1, 1, false, false, true, 'pessoa', 240, 'SU-09', 'Comprador da ordem', 4, 'nao'),
  ('Supply', 'SU-10', 'Tratar pedido de cancelamento da compra', 1, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'SU-10', 'Coord. de Compras', 4, 'nao'),
  ('Supply', 'SU-11', 'Liberar a compra do fabricado', 2, 2, 0, 2, 1, false, false, true, 'pessoa', 480, 'SU-11', 'Analista de Compras', 4, 'sim'),
  ('Supply', 'SU-12', 'Repor pecas (perda na gravacao)', 2, 2, 1, 2, 1, false, false, true, 'pessoa', NULL, 'SU-12', 'Compras', 5, 'sim'),
  ('Supply', 'SU-13', 'Tratar ocorrencia aberta na triagem', 2, 2, 1, 1, 1, false, false, true, 'pessoa', NULL, 'SU-13', 'Compras e Estoque', 4, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Fast', 'FG-01', 'Aceitar ou devolver a O.S.', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'FG-01', 'Coord. de Gravacao', 3, 'nao'),
  ('Fast', 'FG-03', 'Agendar a gravacao', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 480, 'FG-03', 'Coord. de Gravacao', 3, 'sim'),
  ('Fast', 'FG-04', 'Fazer e registrar a primeira peca com foto', 2, 2, 2, 2, 2, false, false, true, 'pessoa', NULL, 'FG-04', 'Tecnico de gravacao', 5, 'sim'),
  ('Fast', 'FG-05', 'Registrar perdas', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'FG-05', 'Tecnico de gravacao', 1, 'nao'),
  ('Fast', 'FG-07', 'Concluir a gravacao ate o fim previsto', 2, 2, 1, 1, 2, false, false, true, 'time', NULL, 'FG-07', 'Lider / tecnico', 5, 'sim'),
  ('Fast', 'FG-08', 'Manusear, embalar e montar kit', 2, 1, 1, 1, 1, false, false, true, 'time', 480, 'FG-08', 'Manuseio', 4, 'sim'),
  ('Fast', 'FG-09', 'Checklist de embalagem', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'FG-09', 'Embalador', 1, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Estoki', 'ES-01', 'Receber e conferir os volumes da compra', 1, 2, 0, 2, 1, false, false, true, 'pessoa', 240, 'ES-01', 'Expedicao - Entrada', 4, 'sim'),
  ('Estoki', 'ES-02', 'Bipar os volumes', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'ES-02', 'Ajudante de carga e descarga', 1, 'nao'),
  ('Estoki', 'ES-04', 'Triar e fazer o controle de qualidade do lote', 2, 2, 1, 2, 1, false, false, true, 'time', 480, 'ES-04', 'Estoque e Triagem', 5, 'sim'),
  ('Estoki', 'ES-06', 'Amostragem na triagem', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'ES-06', 'Especialista de Triagem', 1, 'nao'),
  ('Estoki', 'ES-09', 'Decidir troca ou conserto das reprovadas', 2, 2, 1, 2, 1, false, false, true, 'pessoa', NULL, 'ES-09', 'Coord. de Compras', 5, 'nao'),
  ('Estoki', 'ES-10', 'Conferir pedido completo e separar volumes', 2, 1, 2, 1, 1, false, false, true, 'pessoa', 1440, 'ES-10', 'Expedicao - Saida', 4, 'sim'),
  ('Estoki', 'ES-11', 'Recontar quando a contagem nao bate', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ES-11', 'Expedicao - Saida', 1, 'nao'),
  ('Estoki', 'ES-13', 'Despachar o pedido', 2, 1, 2, 1, 2, false, false, true, 'pessoa', NULL, 'ES-13', 'Expedicao - Saida', 5, 'sim'),
  ('Estoki', 'ES-15', 'Bipe na coleta', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ES-15', 'Expedicao - Saida', 1, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Logistica', 'LO-01', 'Definir a data-limite de despacho', 2, 0, 1, 2, 0, false, false, true, 'pessoa', 480, 'LO-01', 'Logistica', 3, 'nao'),
  ('Logistica', 'LO-02', 'Planejar a coleta (modal)', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'LO-02', 'Logistica', 3, 'sim'),
  ('Logistica', 'LO-03', 'Programar a expedicao (frete, coleta, romaneio)', 2, 1, 2, 1, 0, false, false, true, 'pessoa', 1440, 'LO-03', 'Logistica', 4, 'nao'),
  ('Logistica', 'LO-05', 'Escolher transporte quando nenhuma opcao atende', 2, 2, 2, 1, 0, false, false, true, 'pessoa', NULL, 'LO-05', 'Logistica', 4, 'sim'),
  ('Logistica', 'LO-07', 'Conferir volumes na coleta', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'LO-07', 'Logistica / motorista', 1, 'nao'),
  ('Logistica', 'LO-08', 'Tratar entrega atrasada em transito', 2, 1, 2, 0, 1, false, false, true, 'pessoa', NULL, 'LO-08', 'Logistica', 4, 'sim'),
  ('Logistica', 'LO-10', 'Tratar fatura de frete diferente da cotacao', 0, 1, 0, 1, 0, false, false, true, 'pessoa', NULL, 'LO-10', 'Logistica', 2, 'nao'),
  ('Logistica', 'LO-11', 'Contratar e acompanhar o transporte', 2, 1, 2, 1, 1, false, false, true, 'pessoa', NULL, 'LO-11', 'Logistica', 4, 'sim'),
  ('Logistica', 'LA-03', 'Tratar corrida parada ou fora de rota', 2, 1, 1, 0, 1, false, false, true, 'pessoa', NULL, 'LA-03', 'Logistica', 3, 'sim')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Finance', 'FI-02', 'Pagar fornecedor (parcela da compra)', 2, 2, 0, 2, 2, false, false, true, 'pessoa', 120, 'FI-02', 'Contas a Pagar', 5, 'sim'),
  ('Finance', 'FI-03', 'Validar chave PIX por videochamada', 1, 2, 0, 1, 2, false, false, true, 'pessoa', NULL, 'FI-03', 'A confirmar', 4, 'sim'),
  ('Finance', 'FI-04', 'Aprovar pagamento fora da alada de quem pediu', 2, 2, 0, 2, 2, false, false, true, 'pessoa', 120, 'FI-04', 'Analista / Diretora Financeira', 5, 'nao'),
  ('Finance', 'FI-05', 'Mover para Pagar', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'FI-05', 'Alada', 1, 'nao'),
  ('Finance', 'FI-07', 'Tratar pagamento nao realizado', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'FI-07', 'Analista Financeiro', 4, 'sim'),
  ('Finance', 'FI-10', 'Pagar frete, comissao, vale ou reembolso', 1, 1, 0, 1, 2, false, false, true, 'pessoa', NULL, 'FI-10', 'Contas a Pagar', 3, 'nao'),
  ('Finance', 'FI-22', 'Pagar o saldo do fabricado', 1, 2, 0, 1, 2, false, false, true, 'pessoa', NULL, 'FI-22', 'Contas a Pagar', 4, 'sim'),
  ('Finance', 'FI-23', 'Pagar boleto vencendo', 0, 1, 0, 0, 1, false, false, true, 'pessoa', NULL, 'FI-23', 'A confirmar', 2, 'nao'),
  ('Finance', 'FI-11', 'Analisar credito do cliente', 1, 2, 1, 2, 1, false, false, true, 'pessoa', 120, 'FI-11', 'Analista de credito', 4, 'sim'),
  ('Finance', 'FI-12', 'Emitir boleto, cobrar o sinal e lancar os titulos', 2, 2, 0, 2, 0, false, false, true, 'pessoa', 480, 'FI-12', 'Contas a Receber', 4, 'nao'),
  ('Finance', 'FI-13', 'Cobrar boleto (regua de vencimento)', 0, 2, 1, 0, 0, false, false, true, 'pessoa', NULL, 'FI-13', 'Contas a Receber + vendedor', 2, 'sim'),
  ('Finance', 'FI-14', 'Cobranca de inadimplente', 0, 2, 1, 0, 1, false, false, true, 'pessoa', NULL, 'FI-14', 'Contas a Receber', 3, 'nao'),
  ('Finance', 'FI-16', 'Faturar e emitir a nota do pedido', 2, 2, 2, 2, 2, false, false, true, 'pessoa', 480, 'FI-16', 'Faturamento', 5, 'sim'),
  ('Finance', 'FI-17', 'Corrigir falha na validacao da nota', 2, 1, 1, 2, 1, false, false, true, 'pessoa', NULL, 'FI-17', 'Faturamento', 4, 'nao'),
  ('Finance', 'FI-18', 'Clique de emissao', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'FI-18', 'Faturamento', 1, 'nao'),
  ('Finance', 'FI-19', 'Agir no alerta das 20 h (nota ainda cancelavel)', 0, 2, 1, 0, 2, false, false, true, 'pessoa', NULL, 'FI-19', 'Faturamento', 3, 'nao'),
  ('Finance', 'FI-20', 'Enviar nota de venda e boleto ao cliente', 0, 1, 1, 0, 0, false, false, true, 'pessoa', 480, 'FI-20', 'Faturamento e Contas a Receber', 2, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Singu', 'SI-04', 'Decidir a homologacao do fornecedor', 1, 2, 0, 1, 1, false, false, true, 'pessoa', NULL, 'SI-04', 'Coord. de Compras ou Direcao', 3, 'sim'),
  ('Singu', 'SI-05', 'Video na troca de chave PIX', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'SI-05', 'A confirmar', 1, 'nao'),
  ('Singu', 'SI-07', 'Proteger cliente da carteira', 0, 2, 1, 0, 1, false, false, true, 'pessoa', NULL, 'SI-07', 'Closer', 3, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Administrativo', 'DP-01', 'Aprovar solicitacao de vaga', 0, 1, 0, 1, 0, false, false, true, 'pessoa', NULL, 'DP-01', 'Chefe da area - Direcao', 2, 'nao'),
  ('Administrativo', 'DP-02', 'Cumprir cada etapa da admissao', 0, 1, 0, 1, 1, false, false, true, 'pessoa', NULL, 'DP-02', 'DP / TI / estoque', 2, 'sim'),
  ('Administrativo', 'DP-03', 'Criar acessos do novo colaborador', 0, 0, 0, 2, 0, false, false, true, 'pessoa', NULL, 'DP-03', 'TI', 2, 'nao'),
  ('Administrativo', 'DP-04', 'Confirmar a revogacao de acessos', 0, 2, 2, 0, 2, false, false, true, 'pessoa', NULL, 'DP-04', 'TI', 4, 'nao'),
  ('Administrativo', 'DP-05', 'Aprovar ferias ou ausencia', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'DP-05', 'Chefe, RH e Direcao', 1, 'nao'),
  ('Administrativo', 'DP-06', 'Aprovar e pagar o vale', 0, 1, 0, 1, 1, false, false, true, 'pessoa', NULL, 'DP-06', 'Financeiro', 2, 'nao'),
  ('Administrativo', 'DP-08', 'Fazer a avaliacao de experiencia', 0, 1, 0, 0, 2, false, false, true, 'pessoa', NULL, 'DP-08', 'A confirmar', 2, 'nao'),
  ('Administrativo', 'DP-09', 'Montar/atualizar as trilhas de integracao', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'DP-09', 'RH', 1, 'nao'),
  ('Administrativo', 'DP-10', 'Entregar EPI pedido', 0, 1, 0, 1, 1, false, false, true, 'pessoa', NULL, 'DP-10', 'Estoque', 2, 'sim'),
  ('Administrativo', 'DP-11', 'Validar atestado e ajustar o ponto', 0, 1, 0, 0, 0, false, false, true, 'pessoa', NULL, 'DP-11', 'A confirmar', 1, 'nao'),
  ('Administrativo', 'DP-12', 'Pedir os pagamentos da folha ao Financeiro', 0, 2, 0, 1, 2, false, false, true, 'pessoa', NULL, 'DP-12', 'DP', 3, 'nao'),
  ('Administrativo', 'DP-13', 'Autorizar emprestimo (3 autorizacoes)', 0, 1, 0, 0, 0, false, false, true, 'pessoa', NULL, 'DP-13', 'Coordenador, RH, gestor', 1, 'nao'),
  ('Administrativo', 'DP-14', 'Abrir a admissao do contratado', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'DP-14', 'A confirmar', 1, 'nao'),
  ('Administrativo', 'TI-01', 'Rotina de backup', 0, 2, 1, 1, 2, false, false, true, 'pessoa', NULL, 'TI-01', 'TI', 4, 'nao'),
  ('Administrativo', 'TI-02', 'Renovar licenca/assinatura vencendo', 0, 1, 0, 2, 0, false, false, true, 'pessoa', NULL, 'TI-02', 'A confirmar', 2, 'nao'),
  ('Administrativo', 'LC-01', 'Limpeza do dia', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'LC-01', 'Limpeza e Conservacao', 1, 'nao'),
  ('Administrativo', 'LC-02', 'Compra interna (da solicitacao a retirada)', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'LC-02', 'A confirmar', 1, 'sim')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Zapp', 'ZA-03', 'Promessa da conversa vira tarefa', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-03', 'Quem recebe', 1, 'nao'),
  ('Zapp', 'ZA-04', 'Pode fechar no WhatsApp', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-04', 'Vendedor', 1, 'nao'),
  ('Zapp', 'ZA-05', 'Conversa parada encerrada', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-05', 'Atendente', 1, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Transversal', 'X-01', 'Definir responsavel para papel sem ocupante', 2, 0, 0, 2, 0, false, false, true, 'pessoa', 240, 'X-01', 'Coordenador do time', 3, 'sim'),
  ('Transversal', 'X-02', 'Tratar robo parado', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'X-02', 'Coordenador do time', 3, 'parcial'),
  ('Transversal', 'X-04', 'Tarefa pedida por outro sistema', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-04', 'Quem recebe', 1, 'nao'),
  ('Transversal', 'X-05', 'Tarefa filha replicada para outro time', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-05', 'Quem recebe', 1, 'sim'),
  ('Transversal', 'X-06', 'Tarefa avulsa atribuida', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-06', 'Quem recebe', 1, 'nao'),
  ('Transversal', 'X-07', 'Tarefa recorrente do cargo', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-07', 'O cargo', 1, 'nao'),
  ('Transversal', 'X-08', 'Desbloquear trava de negocio', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-08', 'Quem resolve', 1, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Gifts', 'GI-02', 'Aprovar desconto acima da alada', 0, 1, 2, 1, 0, false, false, true, 'pessoa', 120, 'GI-02', 'Coord. Comercial', 3, 'nao'),
  ('Gifts', 'GI-06', 'Conferir o PDF da proposta', 0, 1, 2, 0, 1, false, false, true, 'pessoa', NULL, 'GI-06', 'Closer', 3, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Design', 'DS-01', 'Criar layout/mockup do produto', 1, 1, 2, 1, 0, false, false, true, 'pessoa', 480, 'DS-01', 'Designer', 3, 'sim'),
  ('Design', 'DS-02', 'Distribuir a fila de criacao', 0, 1, 1, 2, 0, false, false, true, 'pessoa', 240, 'DS-02', 'Coord. de Criacao', 3, 'nao'),
  ('Design', 'DS-04', 'Revisao tecnica do layout', 1, 1, 1, 1, 1, false, false, true, 'pessoa', 120, 'DS-04', 'Coord. de Criacao', 3, 'nao'),
  ('Design', 'DS-07', 'Fechar a O.S. do item', 2, 2, 1, 2, 2, false, false, true, 'pessoa', 480, 'DS-07', 'Coord. de Arte-Final / arte-finalista', 5, 'sim'),
  ('Design', 'DS-07b', 'Aprovar primeira peca (lado tecnico)', 2, 2, 2, 2, 2, false, false, true, 'pessoa', 240, 'DS-07b', 'Coord. de Criacao', 5, 'sim'),
  ('Design', 'DS-09', 'Executar a arte-final', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'DS-09', 'Arte-finalista', 1, 'nao'),
  ('Design', 'DS-10', 'Aprovar a ficha da O.S. (fabricado)', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'DS-10', 'Coord. de Compras', 4, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Supply', 'SU-01', 'Cotar e comprar o item', 2, 2, 0, 2, 1, false, false, true, 'pessoa', 480, 'SU-01', 'Analista de Compras', 4, 'sim'),
  ('Supply', 'SU-03', 'Escolher fornecedor e emitir a ordem de compra', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'SU-03', 'Analista / Coord. de Compras', 4, 'nao'),
  ('Supply', 'SU-05', 'Enviar comprovante ao fornecedor', 2, 1, 0, 1, 0, false, false, true, 'pessoa', 240, 'SU-05', 'Comprador da ordem', 3, 'sim'),
  ('Supply', 'SU-06', 'Cobrar fornecedor atrasado', 2, 1, 1, 2, 0, false, false, true, 'pessoa', NULL, 'SU-06', 'Comprador', 4, 'sim'),
  ('Supply', 'SU-09', 'Comunicar a ocorrencia ao fornecedor', 2, 2, 1, 1, 1, false, false, true, 'pessoa', 240, 'SU-09', 'Comprador da ordem', 4, 'nao'),
  ('Supply', 'SU-10', 'Tratar pedido de cancelamento da compra', 1, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'SU-10', 'Coord. de Compras', 4, 'nao'),
  ('Supply', 'SU-11', 'Liberar a compra do fabricado', 2, 2, 0, 2, 1, false, false, true, 'pessoa', 480, 'SU-11', 'Analista de Compras', 4, 'sim'),
  ('Supply', 'SU-12', 'Repor pecas (perda na gravacao)', 2, 2, 1, 2, 1, false, false, true, 'pessoa', NULL, 'SU-12', 'Compras', 5, 'sim'),
  ('Supply', 'SU-13', 'Tratar ocorrencia aberta na triagem', 2, 2, 1, 1, 1, false, false, true, 'pessoa', NULL, 'SU-13', 'Compras e Estoque', 4, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Fast', 'FG-01', 'Aceitar ou devolver a O.S.', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'FG-01', 'Coord. de Gravacao', 3, 'nao'),
  ('Fast', 'FG-03', 'Agendar a gravacao', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 480, 'FG-03', 'Coord. de Gravacao', 3, 'sim'),
  ('Fast', 'FG-04', 'Fazer e registrar a primeira peca com foto', 2, 2, 2, 2, 2, false, false, true, 'pessoa', NULL, 'FG-04', 'Tecnico de gravacao', 5, 'sim'),
  ('Fast', 'FG-05', 'Registrar perdas', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'FG-05', 'Tecnico de gravacao', 1, 'nao'),
  ('Fast', 'FG-07', 'Concluir a gravacao ate o fim previsto', 2, 2, 1, 1, 2, false, false, true, 'time', NULL, 'FG-07', 'Lider / tecnico', 5, 'sim'),
  ('Fast', 'FG-08', 'Manusear, embalar e montar kit', 2, 1, 1, 1, 1, false, false, true, 'time', 480, 'FG-08', 'Manuseio', 4, 'sim'),
  ('Fast', 'FG-09', 'Checklist de embalagem', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'FG-09', 'Embalador', 1, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Estoki', 'ES-01', 'Receber e conferir os volumes da compra', 1, 2, 0, 2, 1, false, false, true, 'pessoa', 240, 'ES-01', 'Expedicao - Entrada', 4, 'sim'),
  ('Estoki', 'ES-02', 'Bipar os volumes', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'ES-02', 'Ajudante de carga e descarga', 1, 'nao'),
  ('Estoki', 'ES-04', 'Triar e fazer o controle de qualidade do lote', 2, 2, 1, 2, 1, false, false, true, 'time', 480, 'ES-04', 'Estoque e Triagem', 5, 'sim'),
  ('Estoki', 'ES-06', 'Amostragem na triagem', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'ES-06', 'Especialista de Triagem', 1, 'nao'),
  ('Estoki', 'ES-09', 'Decidir troca ou conserto das reprovadas', 2, 2, 1, 2, 1, false, false, true, 'pessoa', NULL, 'ES-09', 'Coord. de Compras', 5, 'nao'),
  ('Estoki', 'ES-10', 'Conferir pedido completo e separar volumes', 2, 1, 2, 1, 1, false, false, true, 'pessoa', 1440, 'ES-10', 'Expedicao - Saida', 4, 'sim'),
  ('Estoki', 'ES-11', 'Recontar quando a contagem nao bate', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ES-11', 'Expedicao - Saida', 1, 'nao'),
  ('Estoki', 'ES-13', 'Despachar o pedido', 2, 1, 2, 1, 2, false, false, true, 'pessoa', NULL, 'ES-13', 'Expedicao - Saida', 5, 'sim'),
  ('Estoki', 'ES-15', 'Bipe na coleta', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ES-15', 'Expedicao - Saida', 1, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Logistica', 'LO-01', 'Definir a data-limite de despacho', 2, 0, 1, 2, 0, false, false, true, 'pessoa', 480, 'LO-01', 'Logistica', 3, 'nao'),
  ('Logistica', 'LO-02', 'Planejar a coleta (modal)', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'LO-02', 'Logistica', 3, 'sim'),
  ('Logistica', 'LO-03', 'Programar a expedicao (frete, coleta, romaneio)', 2, 1, 2, 1, 0, false, false, true, 'pessoa', 1440, 'LO-03', 'Logistica', 4, 'nao'),
  ('Logistica', 'LO-05', 'Escolher transporte quando nenhuma opcao atende', 2, 2, 2, 1, 0, false, false, true, 'pessoa', NULL, 'LO-05', 'Logistica', 4, 'sim'),
  ('Logistica', 'LO-07', 'Conferir volumes na coleta', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'LO-07', 'Logistica / motorista', 1, 'nao'),
  ('Logistica', 'LO-08', 'Tratar entrega atrasada em transito', 2, 1, 2, 0, 1, false, false, true, 'pessoa', NULL, 'LO-08', 'Logistica', 4, 'sim'),
  ('Logistica', 'LO-10', 'Tratar fatura de frete diferente da cotacao', 0, 1, 0, 1, 0, false, false, true, 'pessoa', NULL, 'LO-10', 'Logistica', 2, 'nao'),
  ('Logistica', 'LO-11', 'Contratar e acompanhar o transporte', 2, 1, 2, 1, 1, false, false, true, 'pessoa', NULL, 'LO-11', 'Logistica', 4, 'sim'),
  ('Logistica', 'LA-03', 'Tratar corrida parada ou fora de rota', 2, 1, 1, 0, 1, false, false, true, 'pessoa', NULL, 'LA-03', 'Logistica', 3, 'sim')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Finance', 'FI-02', 'Pagar fornecedor (parcela da compra)', 2, 2, 0, 2, 2, false, false, true, 'pessoa', 120, 'FI-02', 'Contas a Pagar', 5, 'sim'),
  ('Finance', 'FI-03', 'Validar chave PIX por videochamada', 1, 2, 0, 1, 2, false, false, true, 'pessoa', NULL, 'FI-03', 'A confirmar', 4, 'sim'),
  ('Finance', 'FI-04', 'Aprovar pagamento fora da alada de quem pediu', 2, 2, 0, 2, 2, false, false, true, 'pessoa', 120, 'FI-04', 'Analista / Diretora Financeira', 5, 'nao'),
  ('Finance', 'FI-05', 'Mover para Pagar', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'FI-05', 'Alada', 1, 'nao'),
  ('Finance', 'FI-07', 'Tratar pagamento nao realizado', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'FI-07', 'Analista Financeiro', 4, 'sim'),
  ('Finance', 'FI-10', 'Pagar frete, comissao, vale ou reembolso', 1, 1, 0, 1, 2, false, false, true, 'pessoa', NULL, 'FI-10', 'Contas a Pagar', 3, 'nao'),
  ('Finance', 'FI-22', 'Pagar o saldo do fabricado', 1, 2, 0, 1, 2, false, false, true, 'pessoa', NULL, 'FI-22', 'Contas a Pagar', 4, 'sim'),
  ('Finance', 'FI-23', 'Pagar boleto vencendo', 0, 1, 0, 0, 1, false, false, true, 'pessoa', NULL, 'FI-23', 'A confirmar', 2, 'nao'),
  ('Finance', 'FI-11', 'Analisar credito do cliente', 1, 2, 1, 2, 1, false, false, true, 'pessoa', 120, 'FI-11', 'Analista de credito', 4, 'sim'),
  ('Finance', 'FI-12', 'Emitir boleto, cobrar o sinal e lancar os titulos', 2, 2, 0, 2, 0, false, false, true, 'pessoa', 480, 'FI-12', 'Contas a Receber', 4, 'nao'),
  ('Finance', 'FI-13', 'Cobrar boleto (regua de vencimento)', 0, 2, 1, 0, 0, false, false, true, 'pessoa', NULL, 'FI-13', 'Contas a Receber + vendedor', 2, 'sim'),
  ('Finance', 'FI-14', 'Cobranca de inadimplente', 0, 2, 1, 0, 1, false, false, true, 'pessoa', NULL, 'FI-14', 'Contas a Receber', 3, 'nao'),
  ('Finance', 'FI-16', 'Faturar e emitir a nota do pedido', 2, 2, 2, 2, 2, false, false, true, 'pessoa', 480, 'FI-16', 'Faturamento', 5, 'sim'),
  ('Finance', 'FI-17', 'Corrigir falha na validacao da nota', 2, 1, 1, 2, 1, false, false, true, 'pessoa', NULL, 'FI-17', 'Faturamento', 4, 'nao'),
  ('Finance', 'FI-18', 'Clique de emissao', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'FI-18', 'Faturamento', 1, 'nao'),
  ('Finance', 'FI-19', 'Agir no alerta das 20 h (nota ainda cancelavel)', 0, 2, 1, 0, 2, false, false, true, 'pessoa', NULL, 'FI-19', 'Faturamento', 3, 'nao'),
  ('Finance', 'FI-20', 'Enviar nota de venda e boleto ao cliente', 0, 1, 1, 0, 0, false, false, true, 'pessoa', 480, 'FI-20', 'Faturamento e Contas a Receber', 2, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Singu', 'SI-04', 'Decidir a homologacao do fornecedor', 1, 2, 0, 1, 1, false, false, true, 'pessoa', NULL, 'SI-04', 'Coord. de Compras ou Direcao', 3, 'sim'),
  ('Singu', 'SI-05', 'Video na troca de chave PIX', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'SI-05', 'A confirmar', 1, 'nao'),
  ('Singu', 'SI-07', 'Proteger cliente da carteira', 0, 2, 1, 0, 1, false, false, true, 'pessoa', NULL, 'SI-07', 'Closer', 3, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Administrativo', 'DP-01', 'Aprovar solicitacao de vaga', 0, 1, 0, 1, 0, false, false, true, 'pessoa', NULL, 'DP-01', 'Chefe da area - Direcao', 2, 'nao'),
  ('Administrativo', 'DP-02', 'Cumprir cada etapa da admissao', 0, 1, 0, 1, 1, false, false, true, 'pessoa', NULL, 'DP-02', 'DP / TI / estoque', 2, 'sim'),
  ('Administrativo', 'DP-03', 'Criar acessos do novo colaborador', 0, 0, 0, 2, 0, false, false, true, 'pessoa', NULL, 'DP-03', 'TI', 2, 'nao'),
  ('Administrativo', 'DP-04', 'Confirmar a revogacao de acessos', 0, 2, 2, 0, 2, false, false, true, 'pessoa', NULL, 'DP-04', 'TI', 4, 'nao'),
  ('Administrativo', 'DP-05', 'Aprovar ferias ou ausencia', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'DP-05', 'Chefe, RH e Direcao', 1, 'nao'),
  ('Administrativo', 'DP-06', 'Aprovar e pagar o vale', 0, 1, 0, 1, 1, false, false, true, 'pessoa', NULL, 'DP-06', 'Financeiro', 2, 'nao'),
  ('Administrativo', 'DP-08', 'Fazer a avaliacao de experiencia', 0, 1, 0, 0, 2, false, false, true, 'pessoa', NULL, 'DP-08', 'A confirmar', 2, 'nao'),
  ('Administrativo', 'DP-09', 'Montar/atualizar as trilhas de integracao', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'DP-09', 'RH', 1, 'nao'),
  ('Administrativo', 'DP-10', 'Entregar EPI pedido', 0, 1, 0, 1, 1, false, false, true, 'pessoa', NULL, 'DP-10', 'Estoque', 2, 'sim'),
  ('Administrativo', 'DP-11', 'Validar atestado e ajustar o ponto', 0, 1, 0, 0, 0, false, false, true, 'pessoa', NULL, 'DP-11', 'A confirmar', 1, 'nao'),
  ('Administrativo', 'DP-12', 'Pedir os pagamentos da folha ao Financeiro', 0, 2, 0, 1, 2, false, false, true, 'pessoa', NULL, 'DP-12', 'DP', 3, 'nao'),
  ('Administrativo', 'DP-13', 'Autorizar emprestimo (3 autorizacoes)', 0, 1, 0, 0, 0, false, false, true, 'pessoa', NULL, 'DP-13', 'Coordenador, RH, gestor', 1, 'nao'),
  ('Administrativo', 'DP-14', 'Abrir a admissao do contratado', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'DP-14', 'A confirmar', 1, 'nao'),
  ('Administrativo', 'TI-01', 'Rotina de backup', 0, 2, 1, 1, 2, false, false, true, 'pessoa', NULL, 'TI-01', 'TI', 4, 'nao'),
  ('Administrativo', 'TI-02', 'Renovar licenca/assinatura vencendo', 0, 1, 0, 2, 0, false, false, true, 'pessoa', NULL, 'TI-02', 'A confirmar', 2, 'nao'),
  ('Administrativo', 'LC-01', 'Limpeza do dia', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'LC-01', 'Limpeza e Conservacao', 1, 'nao'),
  ('Administrativo', 'LC-02', 'Compra interna (da solicitacao a retirada)', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'LC-02', 'A confirmar', 1, 'sim')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Zapp', 'ZA-03', 'Promessa da conversa vira tarefa', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-03', 'Quem recebe', 1, 'nao'),
  ('Zapp', 'ZA-04', 'Pode fechar no WhatsApp', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-04', 'Vendedor', 1, 'nao'),
  ('Zapp', 'ZA-05', 'Conversa parada encerrada', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-05', 'Atendente', 1, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa) VALUES
  ('Transversal', 'X-01', 'Definir responsavel para papel sem ocupante', 2, 0, 0, 2, 0, false, false, true, 'pessoa', 240, 'X-01', 'Coordenador do time', 3, 'sim'),
  ('Transversal', 'X-02', 'Tratar robo parado', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'X-02', 'Coordenador do time', 3, 'parcial'),
  ('Transversal', 'X-04', 'Tarefa pedida por outro sistema', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-04', 'Quem recebe', 1, 'nao'),
  ('Transversal', 'X-05', 'Tarefa filha replicada para outro time', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-05', 'Quem recebe', 1, 'sim'),
  ('Transversal', 'X-06', 'Tarefa avulsa atribuida', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-06', 'Quem recebe', 1, 'nao'),
  ('Transversal', 'X-07', 'Tarefa recorrente do cargo', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-07', 'O cargo', 1, 'nao'),
  ('Transversal', 'X-08', 'Desbloquear trava de negocio', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-08', 'Quem resolve', 1, 'nao')
ON CONFLICT (sistema, tipo, vigente_de) DO NOTHING;

DECLARE
  v integer;
  v_j jsonb;
  v_peso integer;
  v_teto integer;
  v_bruto integer;
  v_bruto2 integer;
  v_soma integer;
  v_n integer;
  v_uid uuid;
  v_admin uuid;
  v_r jsonb;
BEGIN
  -- 1) Carga inicial: uma linha por gatilho que pontua, sem duplicata.
  SELECT count(*) INTO v_n FROM public.pesos_tarefa;
  IF v_n < 90 THEN
    RAISE EXCEPTION 'carga inicial incompleta: % linha(s)', v_n;
  END IF;
  SELECT count(*) INTO v
  FROM (SELECT sistema, tipo FROM public.pesos_tarefa GROUP BY 1, 2 HAVING count(*) > 1) d;
  IF v > 0 THEN
    RAISE EXCEPTION 'carga inicial duplicou % tipo(s)', v;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.pesos_tarefa WHERE codigo = 'FI-20' AND sistema = 'Finance') THEN
    RAISE EXCEPTION 'a tarefa FI-20 do Exemplo 1 nao entrou na carga';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.pesos_tarefa WHERE codigo = 'CH-22' AND sistema = 'Champions') THEN
    RAISE EXCEPTION 'a tarefa CH-22 do Exemplo 2 nao entrou na carga';
  END IF;

  -- 2b) A carga aplicada ainda tem os 7 gatilhos fora da regra das notas: a mudanca nova
  --     e que os corrige. Se ja estivessem certos, a prova seguinte seria vazia.
  SELECT count(*) INTO v
  FROM public.pesos_tarefa p
  WHERE public.peso_do_caso(p) <> public.faixa_do_peso(
          LEAST(10, p.nota_data + p.nota_dinheiro + p.nota_cliente + p.nota_cascata
                  + p.nota_irreversivel + CASE WHEN p.ajuste_resposta_rapida THEN 1 ELSE 0 END))
        AND NOT p.conta_na_mae;
  IF v = 0 THEN
    RAISE EXCEPTION 'a carga aplicada ja estava toda na regra: as provas da correcao seriam vazias';
  END IF;
  RAISE NOTICE 'partida: % linha(s) fora da regra das notas, que a mudanca nova corrige', v;

COMMIT;
-- Segunda metade das provas, depois da mudanca nova. Mesmo banco, mesma sessao de ensaio.
BEGIN;

  -- P1) A situacao de partida tem mesmo os pesos errados: a trava nova nao serviria
  --     de nada se o banco ja estivesse certo. DP-01 estava com 2 e o dossie diz 1.
  SELECT count(*) INTO v
  FROM public.pesos_tarefa p
  WHERE p.vigencia_fim IS NULL
    AND p.dano_tipico BETWEEN 0 AND 4
    AND p.codigo IN ('DP-01','DP-02','DP-03','DP-04','DP-05')
    AND p.sistema = 'Administrativo'
    AND p.dano_tipico > 1;
  IF v = 0 THEN
    RAISE EXCEPTION 'situacao de partida ja estava corrigida: a prova do bloco de correcao seria vazia';
  END IF;
  RAISE NOTICE 'P1 ok: a carga aplicada ainda estava com peso de dano errado';

  -- P2) A mudanca nova corrigiu: nenhuma linha fora do dossie e as 12 com dano 5
  --     (pagou, emitiu nota, gravou ou despachou) agora cabem na trava.
  SELECT count(*) INTO v_n FROM public.pesos_tarefa WHERE vigencia_fim IS NULL;
  SELECT count(*) INTO v FROM public.pesos_tarefa WHERE dano_tipico = 5 AND vigencia_fim IS NULL;
  IF v <> 12 THEN
    RAISE EXCEPTION 'esperava 12 gatilhos com dano 5, achei %', v;
  END IF;
  IF (SELECT dano_tipico FROM public.pesos_tarefa
       WHERE sistema = 'Administrativo' AND codigo = 'DP-01' AND vigencia_fim IS NULL) <> 1 THEN
    RAISE EXCEPTION 'DP-01 continuou com o peso de dano errado';
  END IF;
  IF (SELECT dano_tipico FROM public.pesos_tarefa
       WHERE sistema = 'Fast' AND codigo = 'FG-08' AND vigencia_fim IS NULL) <> 2 THEN
    RAISE EXCEPTION 'FG-08 continuou com o peso de dano errado';
  END IF;
  RAISE NOTICE 'P2 ok: % linha(s), 12 com dano 5, DP-01 e FG-08 no valor do dossie', v_n;


DO $teste$
DECLARE
  v integer;
  v_j jsonb;
  v_peso integer;
  v_teto integer;
  v_bruto integer;
  v_bruto2 integer;
  v_soma integer;
  v_n integer;
  v_uid uuid;
  v_admin uuid;
  v_r jsonb;
BEGIN
  -- 3) Exemplo 1: FI-20 (peso 2) atrasada 10 h uteis, G1, dano 0, circunstancia 0,75.
  --    Ganho por concluir = 10 (metade de 20). Perda = 7,5 -> 8.
  v_j := public.simular_atraso_da_tarefa('Finance', 'FI-20', 10::numeric, 0::smallint, 'G1', 0.75::numeric, 0::integer);
  IF (v_j ->> 'peso')::integer <> 2 THEN
    RAISE EXCEPTION 'Exemplo 1: peso % (esperado 2)', v_j ->> 'peso';
  END IF;
  IF (v_j ->> 'valor_pontos')::integer <> 20 THEN
    RAISE EXCEPTION 'Exemplo 1: valor % (esperado 20)', v_j ->> 'valor_pontos';
  END IF;
  IF (v_j ->> 'fator_tempo')::numeric <> 0.5 THEN
    RAISE EXCEPTION 'Exemplo 1: tempo % (esperado 0,5)', v_j ->> 'fator_tempo';
  END IF;
  IF (v_j ->> 'perda_aplicada')::integer <> 8 THEN
    RAISE EXCEPTION 'Exemplo 1: perda % (esperado 8)', v_j ->> 'perda_aplicada';
  END IF;
  v_j := public.bonus_da_entrega(2);
  IF (v_j ->> 'total')::integer <> 20 THEN
    RAISE EXCEPTION 'Exemplo 1: ganho no prazo % (esperado 20)', v_j ->> 'total';
  END IF;
  RAISE NOTICE 'Exemplo 1 ok: ganho +10 (metade de 20), perda -8';

  -- 4) Exemplo 2: CH-22 (peso 5) atrasada 20 h uteis, dano 3, G1 -> 150 cortado em 100.
  v_j := public.simular_atraso_da_tarefa('Champions', 'CH-22', 20::numeric, 3::smallint, 'G1', 1::numeric, 600::integer);
  IF (v_j ->> 'valor_pontos')::integer <> 50 THEN
    RAISE EXCEPTION 'Exemplo 2: valor % (esperado 50)', v_j ->> 'valor_pontos';
  END IF;
  IF (v_j ->> 'perda_bruta')::integer <> 150 THEN
    RAISE EXCEPTION 'Exemplo 2: perda bruta % (esperado 150)', v_j ->> 'perda_bruta';
  END IF;
  IF (v_j ->> 'perda_aplicada')::integer <> 100 THEN
    RAISE EXCEPTION 'Exemplo 2: perda aplicada % (esperado 100 no teto G1)', v_j ->> 'perda_aplicada';
  END IF;
  --    Depois o gestor sobe para G2b: 225, teto 5x = 250, teto do mes 180 -> aplica 180.
  v_j := public.simular_atraso_da_tarefa('Champions', 'CH-22', 20::numeric, 3::smallint, 'G2b', 1::numeric, 600::integer);
  IF (v_j ->> 'perda_bruta')::integer <> 225 THEN
    RAISE EXCEPTION 'Exemplo 2 G2b: perda bruta % (esperado 225)', v_j ->> 'perda_bruta';
  END IF;
  IF (v_j ->> 'perda_aplicada')::integer <> 180 THEN
    RAISE EXCEPTION 'Exemplo 2 G2b: perda aplicada % (esperado 180 no teto do mes)', v_j ->> 'perda_aplicada';
  END IF;
  IF (v_j ->> 'perda_cortada_pelo_teto')::integer <> 45 THEN
    RAISE EXCEPTION 'Exemplo 2 G2b: cortado % (esperado 45)', v_j ->> 'perda_cortada_pelo_teto';
  END IF;
  RAISE NOTICE 'Exemplo 2 ok: G1 150 -> 100; G2b 225, aplica 180, corta 45';

  -- 5) Exemplo 4: LO-02 (peso 3) atrasada 10 h uteis, dano 1, G3 -> 56.
-- A especificacao conta 4 na ES-01 (cascata 1), mas a carga entrou com 2 (peso da
-- tarefa 3). O Exemplo 5 e provado com a linha da carga; a divergencia esta na PR.
  v_j := public.simular_atraso_da_tarefa('Logistica', 'LO-02', 10::numeric, 1::smallint, 'G3', 1::numeric, 0::integer);
  IF (v_j ->> 'perda_aplicada')::integer <> 56 THEN
    RAISE EXCEPTION 'Exemplo 4: perda % (esperado 56)', v_j ->> 'perda_aplicada';
  END IF;
  RAISE NOTICE 'Exemplo 4 ok: G3 aplica -56';

  -- 6) Exemplo 5: ES-01 G4, dano 2, 20 h uteis (fator da curva 1,0), sem teto de mes.
  --    A especificacao conta 4 de peso na ES-01 e a carga entrou com 3 (o caso esta na PR),
  --    entao o numero absoluto difere; o que o exemplo prova e que G4 aplica a perda
  --    bruta inteira, sem teto por tarefa nem do mes.
  v_j := public.simular_atraso_da_tarefa('Estoki', 'ES-01', 20::numeric, 2::smallint, 'G4', 1::numeric, 0::integer);
  IF (v_j ->> 'perda_aplicada')::integer <> (v_j ->> 'perda_bruta')::integer THEN
    RAISE EXCEPTION 'Exemplo 5: perda % cortou a bruta %', v_j ->> 'perda_aplicada', v_j ->> 'perda_bruta';
  END IF;
  RAISE NOTICE 'Exemplo 5 ok: G4 aplica a perda inteira, sem teto por tarefa nem do mes';

  -- 7) Exemplo 8: FI-11 (peso 4) com 12 seguidas no prazo; trava sem antecipacao -> 44.
  v_j := public.bonus_da_entrega(4, true, false, 12, false, false);
  IF (v_j ->> 'bonus_antecipacao')::integer <> 0 THEN
    RAISE EXCEPTION 'Exemplo 8: antecipacao % (trava nao tem)', v_j ->> 'bonus_antecipacao';
  END IF;
  IF (v_j ->> 'total')::integer <> 44 THEN
    RAISE EXCEPTION 'Exemplo 8: total % (esperado 44)', v_j ->> 'total';
  END IF;
  RAISE NOTICE 'Exemplo 8 ok: sequencia +10%% -> 44';

  -- 8) Teto de bonus: soma limitada a +100% do valor da tarefa.
  v_j := public.bonus_da_entrega(5, true, true, 30, true, true);
  IF (v_j ->> 'valor_pontos')::integer <> 50 THEN
    RAISE EXCEPTION 'teto de bonus: valor % (esperado 50)', v_j ->> 'valor_pontos';
  END IF;
  -- 10 (antecipacao) + 10 (sequencia) + 25 (critica) + 13 (colega) = 58 pedidos, teto aplica 50.
  IF (v_j ->> 'bonus_bruto')::integer <> 58 THEN
    RAISE EXCEPTION 'teto de bonus: bruto % (esperado 58)', v_j ->> 'bonus_bruto';
  END IF;
  IF (v_j ->> 'bonus_aplicado')::integer <> 50 THEN
    RAISE EXCEPTION 'teto de bonus: aplicado % (esperado 50)', v_j ->> 'bonus_aplicado';
  END IF;
  IF (v_j ->> 'total')::integer <> 100 THEN
    RAISE EXCEPTION 'teto de bonus: total % (esperado 100)', v_j ->> 'total';
  END IF;
  RAISE NOTICE 'teto de bonus ok: 58 pedidos, 50 aplicados';

  -- 9) Ganho no prazo da mesma familia: valor conferido na funcao pura.
  v_r := public.bonus_da_entrega(3);
  IF (v_r ->> 'total')::integer <> 30 THEN
    RAISE EXCEPTION 'ganho no prazo: total % (esperado 30)', v_r ->> 'total';
  END IF;
  RAISE NOTICE 'ganho no prazo ok: 30 pontos';

  -- 10) Estorno gravado: tarefa reaberta lanca a volta da tarefa e do bonus, uma
  --     linha negativa ligada ao original por estorna_id, e nao apaga o ganho antigo.
  v_uid := gen_random_uuid();
  v_admin := gen_random_uuid();
  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  INSERT INTO public.profiles (id) VALUES (v_uid) ON CONFLICT DO NOTHING;
  INSERT INTO public.extrato_pontos (user_id, tipo, pontos, vale_de_verdade, explicacao)
  VALUES (v_uid, 'tarefa', 30, true, 'prova: entrega no prazo');
  INSERT INTO public.extrato_pontos (user_id, tipo, pontos, vale_de_verdade, explicacao)
  VALUES (v_uid, 'bonus', 6, true, 'prova: bonus de sequencia');

  v_r := public.estornar_ganho_da_tarefa(v_uid, 'tarefa', 'tarefa reaberta no teste');
  IF NOT (v_r ->> 'estornado')::boolean THEN
    RAISE EXCEPTION 'estorno da tarefa: % (esperado estornado)', v_r;
  END IF;
  v_r := public.estornar_ganho_da_tarefa(v_uid, 'bonus', 'tarefa reaberta no teste');
  IF NOT (v_r ->> 'estornado')::boolean THEN
    RAISE EXCEPTION 'estorno do bonus: % (esperado estornado)', v_r;
  END IF;

  SELECT COALESCE(sum(pontos), 0) INTO v_soma
  FROM public.extrato_pontos WHERE user_id = v_uid;
  IF v_soma <> 0 THEN
    RAISE EXCEPTION 'estorno: saldo % (esperado 0: 36 ganhos e 36 estornados)', v_soma;
  END IF;
  SELECT count(*) INTO v_soma
  FROM public.extrato_pontos e
  WHERE e.user_id = v_uid
    AND e.tipo = 'estorno_ganho'
    AND e.pontos < 0
    AND e.vale_de_verdade = false
    AND EXISTS (SELECT 1 FROM public.extrato_pontos o WHERE o.id = e.estorna_id AND o.pontos > 0);
  IF v_soma <> 2 THEN
    RAISE EXCEPTION 'estorno: % lancamento(s) ligado(s) ao original (esperado 2)', v_soma;
  END IF;

  -- O mesmo ganho nao volta a ser estornado; sem ganho novo, o segundo pedido nao grava.
  v_r := public.estornar_ganho_da_tarefa(v_uid, 'tarefa', 'repeticao no teste');
  IF (v_r ->> 'estornado')::boolean THEN
    RAISE EXCEPTION 'estorno repetido gravou de novo: %', v_r;
  END IF;
  RAISE NOTICE 'estorno ok: 36 ganhos, 36 estornados, saldo 0, repeticao nao grava';

  
  -- P3) Situacao das funcoes antes do desfazer (o estorno desta mudanca existe).
  IF to_regprocedure('public.estornar_ganho_da_tarefa(uuid, text, text)') IS NULL THEN
    RAISE EXCEPTION 'a mudanca nova nao criou o estorno';
  END IF;
  RAISE NOTICE 'P3 ok: funcoes da mudanca nova no lugar';
END
$teste$;

COMMIT;

\set desfazer `cat supabase/rollbacks/20261304091100_pesos_corrigidos_bonus_e_estorno.down.sql`
:desfazer

BEGIN;

DO $conferencia_desfazer$
DECLARE
  v integer;
  v_5 integer;
  v_trava text;
BEGIN
  -- Os 12 gatilhos com dano 5 voltam a 4: e o unico valor que a trava antiga aceitava.
  SELECT count(*) INTO v_5 FROM public.pesos_tarefa WHERE dano_tipico = 5;
  IF v_5 <> 0 THEN
    RAISE EXCEPTION 'o desfazer deixou % linha(s) com dano 5, que a trava antiga nao aceita', v_5;
  END IF;
  -- DP-01 volta a 2, o valor que a carga aplicada tinha.
  IF (SELECT dano_tipico FROM public.pesos_tarefa
       WHERE sistema = 'Administrativo' AND codigo = 'DP-01' AND vigencia_fim IS NULL) <> 2 THEN
    RAISE EXCEPTION 'o desfazer nao devolveu DP-01 ao valor de antes';
  END IF;
  IF to_regprocedure('public.estornar_ganho_da_tarefa(uuid, text, text)') IS NOT NULL THEN
    RAISE EXCEPTION 'o desfazer deixou a funcao de estorno';
  END IF;
  -- A trava de volta e a de 0..4.
  SELECT pg_get_constraintdef(c.oid) INTO v_trava
  FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid
  WHERE t.relname = 'pesos_tarefa' AND c.contype = 'c' AND c.conname = 'pesos_tarefa_dano_tipico_check';
  IF v_trava IS NULL OR position('4' in v_trava) = 0 OR position('5' in v_trava) > 0 THEN
    RAISE EXCEPTION 'trava de dano nao voltou para 0..4: %', v_trava;
  END IF;
  -- A lista voltou a versao sem dano tipico.
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_name = 'listar_pesos_tarefa' AND column_name = 'dano_tipico') THEN
    RAISE EXCEPTION 'a lista continuou mostrando dano tipico depois do desfazer';
  END IF;
  RAISE NOTICE 'P3 ok: desfazer devolveu os pesos, a trava 0..4, a lista e tirou o estorno';
END
$conferencia_desfazer$;

COMMIT;

