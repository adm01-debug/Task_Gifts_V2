BEGIN;

-- E456 (2a parte) - pesos de dano corrigidos, bonus com teto e estorno.
-- Mudanca NOVA em cima da 20261304090000, que ja esta aplicada na producao: arquivo
-- aplicado nao se muda, senao a main passa a dizer uma coisa e o banco outra. Tudo
-- aqui parte dos valores que estao em public.pesos_tarefa hoje.
--
-- 1) dano_tipico nasceu com trava de 0 a 4; o dossie tem 12 gatilhos com dano 5
--    (pagou, emitiu nota, gravou ou despachou) e a trava passa a 0..5. A coluna nasce
--    aqui se nao existir: o banco de ensaio pode nao ter passado pela carga anterior.
-- 2) a lista da tela passa a mostrar codigo, cargo, dano tipico e causa externa.
-- 3) o bonus da entrega com teto de +100% e o cobriu colega (+25%).
-- 4) o estorno do ganho quando a tarefa reabre: lancamento novo ligado ao original,
--    nada e apagado.
--
-- Ordem: coluna e trava; lista da tela; correcao dos pesos (gatilho de guarda
-- desligado so durante a correcao); carga das 104 linhas, que e o unico jeito de o
-- dano 5 existir quando a carga da 04090000 nao rodou antes; bonus; estorno.
--
-- Desfazer: supabase/rollbacks/20261304091100_pesos_corrigidos_bonus_e_estorno.down.sql
--
ALTER TABLE public.pesos_tarefa
  ADD COLUMN IF NOT EXISTS codigo text,
  ADD COLUMN IF NOT EXISTS cargo text,
  ADD COLUMN IF NOT EXISTS dano_tipico smallint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS causa_externa text NOT NULL DEFAULT 'nao';

ALTER TABLE public.pesos_tarefa DROP CONSTRAINT IF EXISTS pesos_tarefa_dano_tipico_check;
ALTER TABLE public.pesos_tarefa
  ADD CONSTRAINT pesos_tarefa_dano_tipico_check CHECK (dano_tipico BETWEEN 0 AND 5);
ALTER TABLE public.pesos_tarefa DROP CONSTRAINT IF EXISTS pesos_tarefa_causa_externa_check;
ALTER TABLE public.pesos_tarefa
  ADD CONSTRAINT pesos_tarefa_causa_externa_check
  CHECK (causa_externa IN ('nao', 'parcial', 'sim'));

DO $confere_pesos$
DECLARE
  v integer;
BEGIN
  SELECT count(*) INTO v
  FROM public.pesos_tarefa p
  WHERE public.peso_do_caso(p) <> public.faixa_do_peso(
          LEAST(10, p.nota_data + p.nota_dinheiro + p.nota_cliente + p.nota_cascata
                  + p.nota_irreversivel + CASE WHEN p.ajuste_resposta_rapida THEN 1 ELSE 0 END))
        AND NOT p.conta_na_mae;
  IF v > 0 THEN
    RAISE EXCEPTION 'carga de pesos com % linha(s) fora da regra das notas', v;
  END IF;
END
$confere_pesos$;

-- A carga nao passa pelo gatilho de guarda de proposito: e dado inicial do sistema,
-- nao cadastro de pessoa. O gatilho recusa quem grava sem usuario logado, e mudanca de
-- banco roda sem usuario. Desliga so ele aqui e religa no fim, com conferencia: se o
-- arquivo parar no meio, a transacao desfaz e o gatilho nunca fica solto.
DO $guarda_fora$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger
                  WHERE tgrelid = 'public.pesos_tarefa'::regclass
                    AND tgname = 'pesos_tarefa_antes_de_gravar')
     AND NOT EXISTS (SELECT 1 FROM pg_trigger
                      WHERE tgrelid = 'public.pesos_tarefa'::regclass
                        AND tgname = 'pesos_tarefa_guarda') THEN
    RAISE EXCEPTION 'nao achei o gatilho de guarda de pesos_tarefa (esperado pesos_tarefa_antes_de_gravar)';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_trigger
              WHERE tgrelid = 'public.pesos_tarefa'::regclass
                AND tgname = 'pesos_tarefa_antes_de_gravar') THEN
    ALTER TABLE public.pesos_tarefa DISABLE TRIGGER pesos_tarefa_antes_de_gravar;
  ELSE
    ALTER TABLE public.pesos_tarefa DISABLE TRIGGER pesos_tarefa_guarda;
  END IF;
END
$guarda_fora$;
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

-- Correcao dos pesos de dano tipico.
-- A carga da 20261304090000 ja esta aplicada na producao e, pela regra do projeto,
-- arquivo aplicado nao se muda: a correcao entra aqui, aparte. Cada linha leva
-- (sistema, codigo, dano que esta no banco hoje, dano correto) e so grava quando o
-- valor encontrado e o de hoje, para que rodar duas vezes nao regrave nem minta.
INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.sistema::text, v.tipo::text, v.rotulo::text, v.nota_data::smallint, v.nota_dinheiro::smallint, v.nota_cliente::smallint,
       v.nota_cascata::smallint, v.nota_irreversivel::smallint, v.conta_na_mae, v.ajuste_resposta_rapida,
       v.aceita_bonus_antecipacao, v.pontua_por::text,
       v.prazo_minutos::integer, v.codigo::text, v.cargo::text, v.dano_tipico::smallint, v.causa_externa::text
FROM (VALUES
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
  ('Champions', 'CH-23', 'Revisar layout e enviar ao cliente', 1, 1, 2, 1, 0, false, false, true, 'pessoa', NULL, 'CH-23', 'Closer', 3, 'nao'),
  ('Gifts', 'GI-02', 'Aprovar desconto acima da alada', 0, 1, 2, 1, 0, false, false, true, 'pessoa', 120, 'GI-02', 'Coord. Comercial', 3, 'nao'),
  ('Gifts', 'GI-06', 'Conferir o PDF da proposta', 0, 1, 2, 0, 1, false, false, true, 'pessoa', NULL, 'GI-06', 'Closer', 3, 'nao'),
  ('Design', 'DS-01', 'Criar layout/mockup do produto', 1, 1, 2, 1, 0, false, false, true, 'pessoa', 480, 'DS-01', 'Designer', 3, 'sim'),
  ('Design', 'DS-02', 'Distribuir a fila de criacao', 0, 1, 1, 2, 0, false, false, true, 'pessoa', 240, 'DS-02', 'Coord. de Criacao', 3, 'nao'),
  ('Design', 'DS-04', 'Revisao tecnica do layout', 1, 1, 1, 1, 1, false, false, true, 'pessoa', 120, 'DS-04', 'Coord. de Criacao', 3, 'nao'),
  ('Design', 'DS-07', 'Fechar a O.S. do item', 2, 2, 1, 2, 2, false, false, true, 'pessoa', 480, 'DS-07', 'Coord. de Arte-Final / arte-finalista', 5, 'sim'),
  ('Design', 'DS-07b', 'Aprovar primeira peca (lado tecnico)', 2, 2, 2, 2, 2, false, false, true, 'pessoa', 240, 'DS-07b', 'Coord. de Criacao', 5, 'sim'),
  ('Design', 'DS-09', 'Executar a arte-final', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'DS-09', 'Arte-finalista', 1, 'nao'),
  ('Design', 'DS-10', 'Aprovar a ficha da O.S. (fabricado)', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'DS-10', 'Coord. de Compras', 4, 'nao'),
  ('Supply', 'SU-01', 'Cotar e comprar o item', 2, 2, 0, 2, 1, false, false, true, 'pessoa', 480, 'SU-01', 'Analista de Compras', 4, 'sim'),
  ('Supply', 'SU-03', 'Escolher fornecedor e emitir a ordem de compra', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'SU-03', 'Analista / Coord. de Compras', 4, 'nao'),
  ('Supply', 'SU-05', 'Enviar comprovante ao fornecedor', 2, 1, 0, 1, 0, false, false, true, 'pessoa', 240, 'SU-05', 'Comprador da ordem', 3, 'sim'),
  ('Supply', 'SU-06', 'Cobrar fornecedor atrasado', 2, 1, 1, 2, 0, false, false, true, 'pessoa', NULL, 'SU-06', 'Comprador', 4, 'sim'),
  ('Supply', 'SU-09', 'Comunicar a ocorrencia ao fornecedor', 2, 2, 1, 1, 1, false, false, true, 'pessoa', 240, 'SU-09', 'Comprador da ordem', 4, 'nao'),
  ('Supply', 'SU-10', 'Tratar pedido de cancelamento da compra', 1, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'SU-10', 'Coord. de Compras', 4, 'nao'),
  ('Supply', 'SU-11', 'Liberar a compra do fabricado', 2, 2, 0, 2, 1, false, false, true, 'pessoa', 480, 'SU-11', 'Analista de Compras', 4, 'sim'),
  ('Supply', 'SU-12', 'Repor pecas (perda na gravacao)', 2, 2, 1, 2, 1, false, false, true, 'pessoa', NULL, 'SU-12', 'Compras', 5, 'sim'),
  ('Supply', 'SU-13', 'Tratar ocorrencia aberta na triagem', 2, 2, 1, 1, 1, false, false, true, 'pessoa', NULL, 'SU-13', 'Compras e Estoque', 4, 'nao'),
  ('Fast', 'FG-01', 'Aceitar ou devolver a O.S.', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'FG-01', 'Coord. de Gravacao', 3, 'nao'),
  ('Fast', 'FG-03', 'Agendar a gravacao', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 480, 'FG-03', 'Coord. de Gravacao', 3, 'sim'),
  ('Fast', 'FG-04', 'Fazer e registrar a primeira peca com foto', 2, 2, 2, 2, 2, false, false, true, 'pessoa', NULL, 'FG-04', 'Tecnico de gravacao', 5, 'sim'),
  ('Fast', 'FG-05', 'Registrar perdas', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'FG-05', 'Tecnico de gravacao', 1, 'nao'),
  ('Fast', 'FG-07', 'Concluir a gravacao ate o fim previsto', 2, 2, 1, 1, 2, false, false, true, 'time', NULL, 'FG-07', 'Lider / tecnico', 5, 'sim'),
  ('Fast', 'FG-08', 'Manusear, embalar e montar kit', 2, 1, 1, 1, 1, false, false, true, 'time', 480, 'FG-08', 'Manuseio', 4, 'sim'),
  ('Fast', 'FG-09', 'Checklist de embalagem', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'FG-09', 'Embalador', 1, 'nao'),
  ('Estoki', 'ES-01', 'Receber e conferir os volumes da compra', 1, 2, 0, 2, 1, false, false, true, 'pessoa', 240, 'ES-01', 'Expedicao - Entrada', 4, 'sim'),
  ('Estoki', 'ES-02', 'Bipar os volumes', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'ES-02', 'Ajudante de carga e descarga', 1, 'nao'),
  ('Estoki', 'ES-04', 'Triar e fazer o controle de qualidade do lote', 2, 2, 1, 2, 1, false, false, true, 'time', 480, 'ES-04', 'Estoque e Triagem', 5, 'sim'),
  ('Estoki', 'ES-06', 'Amostragem na triagem', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'ES-06', 'Especialista de Triagem', 1, 'nao'),
  ('Estoki', 'ES-09', 'Decidir troca ou conserto das reprovadas', 2, 2, 1, 2, 1, false, false, true, 'pessoa', NULL, 'ES-09', 'Coord. de Compras', 5, 'nao'),
  ('Estoki', 'ES-10', 'Conferir pedido completo e separar volumes', 2, 1, 2, 1, 1, false, false, true, 'pessoa', 1440, 'ES-10', 'Expedicao - Saida', 4, 'sim'),
  ('Estoki', 'ES-11', 'Recontar quando a contagem nao bate', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ES-11', 'Expedicao - Saida', 1, 'nao'),
  ('Estoki', 'ES-13', 'Despachar o pedido', 2, 1, 2, 1, 2, false, false, true, 'pessoa', NULL, 'ES-13', 'Expedicao - Saida', 5, 'sim'),
  ('Estoki', 'ES-15', 'Bipe na coleta', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ES-15', 'Expedicao - Saida', 1, 'nao'),
  ('Logistica', 'LO-01', 'Definir a data-limite de despacho', 2, 0, 1, 2, 0, false, false, true, 'pessoa', 480, 'LO-01', 'Logistica', 3, 'nao'),
  ('Logistica', 'LO-02', 'Planejar a coleta (modal)', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'LO-02', 'Logistica', 3, 'sim'),
  ('Logistica', 'LO-03', 'Programar a expedicao (frete, coleta, romaneio)', 2, 1, 2, 1, 0, false, false, true, 'pessoa', 1440, 'LO-03', 'Logistica', 4, 'nao'),
  ('Logistica', 'LO-05', 'Escolher transporte quando nenhuma opcao atende', 2, 2, 2, 1, 0, false, false, true, 'pessoa', NULL, 'LO-05', 'Logistica', 4, 'sim'),
  ('Logistica', 'LO-07', 'Conferir volumes na coleta', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'LO-07', 'Logistica / motorista', 1, 'nao'),
  ('Logistica', 'LO-08', 'Tratar entrega atrasada em transito', 2, 1, 2, 0, 1, false, false, true, 'pessoa', NULL, 'LO-08', 'Logistica', 4, 'sim'),
  ('Logistica', 'LO-10', 'Tratar fatura de frete diferente da cotacao', 0, 1, 0, 1, 0, false, false, true, 'pessoa', NULL, 'LO-10', 'Logistica', 2, 'nao'),
  ('Logistica', 'LO-11', 'Contratar e acompanhar o transporte', 2, 1, 2, 1, 1, false, false, true, 'pessoa', NULL, 'LO-11', 'Logistica', 4, 'sim'),
  ('Logistica', 'LA-03', 'Tratar corrida parada ou fora de rota', 2, 1, 1, 0, 1, false, false, true, 'pessoa', NULL, 'LA-03', 'Logistica', 3, 'sim'),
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
  ('Finance', 'FI-20', 'Enviar nota de venda e boleto ao cliente', 0, 1, 1, 0, 0, false, false, true, 'pessoa', 480, 'FI-20', 'Faturamento e Contas a Receber', 2, 'nao'),
  ('Singu', 'SI-04', 'Decidir a homologacao do fornecedor', 1, 2, 0, 1, 1, false, false, true, 'pessoa', NULL, 'SI-04', 'Coord. de Compras ou Direcao', 3, 'sim'),
  ('Singu', 'SI-05', 'Video na troca de chave PIX', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'SI-05', 'A confirmar', 1, 'nao'),
  ('Singu', 'SI-07', 'Proteger cliente da carteira', 0, 2, 1, 0, 1, false, false, true, 'pessoa', NULL, 'SI-07', 'Closer', 3, 'nao'),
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
  ('Administrativo', 'LC-02', 'Compra interna (da solicitacao a retirada)', 0, 0, 0, 1, 0, false, false, true, 'pessoa', NULL, 'LC-02', 'A confirmar', 1, 'sim'),
  ('Zapp', 'ZA-03', 'Promessa da conversa vira tarefa', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-03', 'Quem recebe', 1, 'nao'),
  ('Zapp', 'ZA-04', 'Pode fechar no WhatsApp', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-04', 'Vendedor', 1, 'nao'),
  ('Zapp', 'ZA-05', 'Conversa parada encerrada', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-05', 'Atendente', 1, 'nao'),
  ('Transversal', 'X-01', 'Definir responsavel para papel sem ocupante', 2, 0, 0, 2, 0, false, false, true, 'pessoa', 240, 'X-01', 'Coordenador do time', 3, 'sim'),
  ('Transversal', 'X-02', 'Tratar robo parado', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'X-02', 'Coordenador do time', 3, 'parcial'),
  ('Transversal', 'X-04', 'Tarefa pedida por outro sistema', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-04', 'Quem recebe', 1, 'nao'),
  ('Transversal', 'X-05', 'Tarefa filha replicada para outro time', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-05', 'Quem recebe', 1, 'sim'),
  ('Transversal', 'X-06', 'Tarefa avulsa atribuida', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-06', 'Quem recebe', 1, 'nao'),
  ('Transversal', 'X-07', 'Tarefa recorrente do cargo', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-07', 'O cargo', 1, 'nao'),
  ('Transversal', 'X-08', 'Desbloquear trava de negocio', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-08', 'Quem resolve', 1, 'nao')
) AS v(sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa o
                     WHERE o.sistema = v.sistema AND o.codigo = v.codigo);

DO $correcao$
DECLARE
  r record;
  n integer := 0;
  total integer := 0;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('Administrativo', 'DP-01', 1, 2),
    ('Administrativo', 'DP-02', 1, 2),
    ('Administrativo', 'DP-03', 1, 2),
    ('Administrativo', 'DP-04', 3, 4),
    ('Administrativo', 'DP-05', 0, 1),
    ('Administrativo', 'DP-06', 1, 2),
    ('Administrativo', 'DP-09', 0, 1),
    ('Administrativo', 'DP-13', 0, 1),
    ('Administrativo', 'DP-14', 0, 1),
    ('Administrativo', 'LC-01', 0, 1),
    ('Administrativo', 'LC-02', 0, 1),
    ('Administrativo', 'TI-02', 1, 2),
    ('Champions', 'CH-01', 2, 3),
    ('Champions', 'CH-02', 4, 3),
    ('Champions', 'CH-03', 0, 1),
    ('Champions', 'CH-07', 4, 3),
    ('Champions', 'CH-14', 4, 3),
    ('Champions', 'CH-20', 1, 3),
    ('Champions', 'CH-21', 2, 4),
    ('Champions', 'CH-22', 3, 5),
    ('Champions', 'CH-23', 2, 3),
    ('Design', 'DS-01', 2, 3),
    ('Design', 'DS-02', 1, 3),
    ('Design', 'DS-04', 2, 3),
    ('Design', 'DS-07', 3, 5),
    ('Design', 'DS-07b', 3, 5),
    ('Design', 'DS-09', 0, 1),
    ('Design', 'DS-10', 2, 4),
    ('Estoki', 'ES-01', 2, 4),
    ('Estoki', 'ES-02', 0, 1),
    ('Estoki', 'ES-04', 3, 5),
    ('Estoki', 'ES-06', 0, 1),
    ('Estoki', 'ES-09', 3, 5),
    ('Estoki', 'ES-10', 3, 4),
    ('Estoki', 'ES-11', 0, 1),
    ('Estoki', 'ES-13', 4, 5),
    ('Estoki', 'ES-15', 0, 1),
    ('Fast', 'FG-01', 1, 3),
    ('Fast', 'FG-03', 2, 3),
    ('Fast', 'FG-04', 4, 5),
    ('Fast', 'FG-05', 2, 1),
    ('Fast', 'FG-07', 3, 5),
    ('Fast', 'FG-08', 2, 4),
    ('Fast', 'FG-09', 0, 1),
    ('Finance', 'FI-02', 3, 5),
    ('Finance', 'FI-03', 3, 4),
    ('Finance', 'FI-04', 3, 5),
    ('Finance', 'FI-05', 0, 1),
    ('Finance', 'FI-07', 3, 4),
    ('Finance', 'FI-10', 2, 3),
    ('Finance', 'FI-11', 3, 4),
    ('Finance', 'FI-12', 2, 4),
    ('Finance', 'FI-13', 1, 2),
    ('Finance', 'FI-14', 1, 3),
    ('Finance', 'FI-16', 4, 5),
    ('Finance', 'FI-18', 0, 1),
    ('Finance', 'FI-19', 2, 3),
    ('Finance', 'FI-20', 1, 2),
    ('Finance', 'FI-22', 3, 4),
    ('Finance', 'FI-23', 1, 2),
    ('Gifts', 'GI-02', 2, 3),
    ('Gifts', 'GI-06', 2, 3),
    ('Logistica', 'LA-03', 4, 3),
    ('Logistica', 'LO-02', 2, 3),
    ('Logistica', 'LO-03', 3, 4),
    ('Logistica', 'LO-05', 3, 4),
    ('Logistica', 'LO-07', 0, 1),
    ('Logistica', 'LO-10', 1, 2),
    ('Singu', 'SI-04', 2, 3),
    ('Singu', 'SI-05', 0, 1),
    ('Singu', 'SI-07', 2, 3),
    ('Supply', 'SU-01', 3, 4),
    ('Supply', 'SU-03', 3, 4),
    ('Supply', 'SU-06', 3, 4),
    ('Supply', 'SU-09', 3, 4),
    ('Supply', 'SU-10', 3, 4),
    ('Supply', 'SU-11', 3, 4),
    ('Supply', 'SU-12', 4, 5),
    ('Supply', 'SU-13', 3, 4),
    ('Transversal', 'X-01', 2, 3),
    ('Transversal', 'X-02', 2, 3),
    ('Transversal', 'X-04', 0, 1),
    ('Transversal', 'X-05', 0, 1),
    ('Transversal', 'X-06', 0, 1),
    ('Transversal', 'X-07', 0, 1),
    ('Transversal', 'X-08', 0, 1),
    ('Zapp', 'ZA-04', 0, 1),
    ('Zapp', 'ZA-05', 0, 1)
  ) AS t(sistema, codigo, dano_atual, dano)
  LOOP
    total := total + 1;
    UPDATE public.pesos_tarefa p
       SET dano_tipico = r.dano
     WHERE p.sistema = r.sistema
       AND p.codigo = r.codigo
       AND p.dano_tipico = r.dano_atual
       AND NOT EXISTS (SELECT 1 FROM public.pesos_tarefa n WHERE n.sistema = p.sistema AND n.codigo = p.codigo AND n.vigente_de > p.vigente_de);
    GET DIAGNOSTICS n = ROW_COUNT;
    -- Ja corrigido numa rodada anterior (mesma carga repetida): nao e defeito.
    IF n = 0 AND NOT EXISTS (SELECT 1 FROM public.pesos_tarefa q
                              WHERE q.sistema = r.sistema AND q.codigo = r.codigo
                                AND q.vigente_de = (SELECT max(m.vigente_de) FROM public.pesos_tarefa m
                                                     WHERE m.sistema = r.sistema AND m.codigo = r.codigo)
                                AND q.dano_tipico = r.dano) THEN
      RAISE EXCEPTION 'peso %-% nao esta com dano % como esperado', r.sistema, r.codigo, r.dano_atual;
    END IF;
  END LOOP;
  RAISE NOTICE 'pesos corrigidos: % linha(s) conferida(s)', total;
END
$correcao$;


INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.sistema::text, v.tipo::text, v.rotulo::text, v.nota_data::smallint, v.nota_dinheiro::smallint, v.nota_cliente::smallint,
       v.nota_cascata::smallint, v.nota_irreversivel::smallint, v.conta_na_mae, v.ajuste_resposta_rapida,
       v.aceita_bonus_antecipacao, v.pontua_por::text,
       v.prazo_minutos::integer, v.codigo::text, v.cargo::text, v.dano_tipico::smallint, v.causa_externa::text
FROM (VALUES
  ('Gifts', 'GI-02', 'Aprovar desconto acima da alada', 0, 1, 2, 1, 0, false, false, true, 'pessoa', 120, 'GI-02', 'Coord. Comercial', 3, 'nao'),
  ('Gifts', 'GI-06', 'Conferir o PDF da proposta', 0, 1, 2, 0, 1, false, false, true, 'pessoa', NULL, 'GI-06', 'Closer', 3, 'nao')
) AS v(sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa o
                     WHERE o.sistema = v.sistema AND o.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.sistema::text, v.tipo::text, v.rotulo::text, v.nota_data::smallint, v.nota_dinheiro::smallint, v.nota_cliente::smallint,
       v.nota_cascata::smallint, v.nota_irreversivel::smallint, v.conta_na_mae, v.ajuste_resposta_rapida,
       v.aceita_bonus_antecipacao, v.pontua_por::text,
       v.prazo_minutos::integer, v.codigo::text, v.cargo::text, v.dano_tipico::smallint, v.causa_externa::text
FROM (VALUES
  ('Design', 'DS-01', 'Criar layout/mockup do produto', 1, 1, 2, 1, 0, false, false, true, 'pessoa', 480, 'DS-01', 'Designer', 3, 'sim'),
  ('Design', 'DS-02', 'Distribuir a fila de criacao', 0, 1, 1, 2, 0, false, false, true, 'pessoa', 240, 'DS-02', 'Coord. de Criacao', 3, 'nao'),
  ('Design', 'DS-04', 'Revisao tecnica do layout', 1, 1, 1, 1, 1, false, false, true, 'pessoa', 120, 'DS-04', 'Coord. de Criacao', 3, 'nao'),
  ('Design', 'DS-07', 'Fechar a O.S. do item', 2, 2, 1, 2, 2, false, false, true, 'pessoa', 480, 'DS-07', 'Coord. de Arte-Final / arte-finalista', 5, 'sim'),
  ('Design', 'DS-07b', 'Aprovar primeira peca (lado tecnico)', 2, 2, 2, 2, 2, false, false, true, 'pessoa', 240, 'DS-07b', 'Coord. de Criacao', 5, 'sim'),
  ('Design', 'DS-09', 'Executar a arte-final', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'DS-09', 'Arte-finalista', 1, 'nao'),
  ('Design', 'DS-10', 'Aprovar a ficha da O.S. (fabricado)', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'DS-10', 'Coord. de Compras', 4, 'nao')
) AS v(sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa o
                     WHERE o.sistema = v.sistema AND o.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.sistema::text, v.tipo::text, v.rotulo::text, v.nota_data::smallint, v.nota_dinheiro::smallint, v.nota_cliente::smallint,
       v.nota_cascata::smallint, v.nota_irreversivel::smallint, v.conta_na_mae, v.ajuste_resposta_rapida,
       v.aceita_bonus_antecipacao, v.pontua_por::text,
       v.prazo_minutos::integer, v.codigo::text, v.cargo::text, v.dano_tipico::smallint, v.causa_externa::text
FROM (VALUES
  ('Supply', 'SU-01', 'Cotar e comprar o item', 2, 2, 0, 2, 1, false, false, true, 'pessoa', 480, 'SU-01', 'Analista de Compras', 4, 'sim'),
  ('Supply', 'SU-03', 'Escolher fornecedor e emitir a ordem de compra', 2, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'SU-03', 'Analista / Coord. de Compras', 4, 'nao'),
  ('Supply', 'SU-05', 'Enviar comprovante ao fornecedor', 2, 1, 0, 1, 0, false, false, true, 'pessoa', 240, 'SU-05', 'Comprador da ordem', 3, 'sim'),
  ('Supply', 'SU-06', 'Cobrar fornecedor atrasado', 2, 1, 1, 2, 0, false, false, true, 'pessoa', NULL, 'SU-06', 'Comprador', 4, 'sim'),
  ('Supply', 'SU-09', 'Comunicar a ocorrencia ao fornecedor', 2, 2, 1, 1, 1, false, false, true, 'pessoa', 240, 'SU-09', 'Comprador da ordem', 4, 'nao'),
  ('Supply', 'SU-10', 'Tratar pedido de cancelamento da compra', 1, 2, 0, 2, 1, false, false, true, 'pessoa', NULL, 'SU-10', 'Coord. de Compras', 4, 'nao'),
  ('Supply', 'SU-11', 'Liberar a compra do fabricado', 2, 2, 0, 2, 1, false, false, true, 'pessoa', 480, 'SU-11', 'Analista de Compras', 4, 'sim'),
  ('Supply', 'SU-12', 'Repor pecas (perda na gravacao)', 2, 2, 1, 2, 1, false, false, true, 'pessoa', NULL, 'SU-12', 'Compras', 5, 'sim'),
  ('Supply', 'SU-13', 'Tratar ocorrencia aberta na triagem', 2, 2, 1, 1, 1, false, false, true, 'pessoa', NULL, 'SU-13', 'Compras e Estoque', 4, 'nao')
) AS v(sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa o
                     WHERE o.sistema = v.sistema AND o.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.sistema::text, v.tipo::text, v.rotulo::text, v.nota_data::smallint, v.nota_dinheiro::smallint, v.nota_cliente::smallint,
       v.nota_cascata::smallint, v.nota_irreversivel::smallint, v.conta_na_mae, v.ajuste_resposta_rapida,
       v.aceita_bonus_antecipacao, v.pontua_por::text,
       v.prazo_minutos::integer, v.codigo::text, v.cargo::text, v.dano_tipico::smallint, v.causa_externa::text
FROM (VALUES
  ('Fast', 'FG-01', 'Aceitar ou devolver a O.S.', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'FG-01', 'Coord. de Gravacao', 3, 'nao'),
  ('Fast', 'FG-03', 'Agendar a gravacao', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 480, 'FG-03', 'Coord. de Gravacao', 3, 'sim'),
  ('Fast', 'FG-04', 'Fazer e registrar a primeira peca com foto', 2, 2, 2, 2, 2, false, false, true, 'pessoa', NULL, 'FG-04', 'Tecnico de gravacao', 5, 'sim'),
  ('Fast', 'FG-05', 'Registrar perdas', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'FG-05', 'Tecnico de gravacao', 1, 'nao'),
  ('Fast', 'FG-07', 'Concluir a gravacao ate o fim previsto', 2, 2, 1, 1, 2, false, false, true, 'time', NULL, 'FG-07', 'Lider / tecnico', 5, 'sim'),
  ('Fast', 'FG-08', 'Manusear, embalar e montar kit', 2, 1, 1, 1, 1, false, false, true, 'time', 480, 'FG-08', 'Manuseio', 4, 'sim'),
  ('Fast', 'FG-09', 'Checklist de embalagem', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'FG-09', 'Embalador', 1, 'nao')
) AS v(sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa o
                     WHERE o.sistema = v.sistema AND o.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.sistema::text, v.tipo::text, v.rotulo::text, v.nota_data::smallint, v.nota_dinheiro::smallint, v.nota_cliente::smallint,
       v.nota_cascata::smallint, v.nota_irreversivel::smallint, v.conta_na_mae, v.ajuste_resposta_rapida,
       v.aceita_bonus_antecipacao, v.pontua_por::text,
       v.prazo_minutos::integer, v.codigo::text, v.cargo::text, v.dano_tipico::smallint, v.causa_externa::text
FROM (VALUES
  ('Estoki', 'ES-01', 'Receber e conferir os volumes da compra', 1, 2, 0, 2, 1, false, false, true, 'pessoa', 240, 'ES-01', 'Expedicao - Entrada', 4, 'sim'),
  ('Estoki', 'ES-02', 'Bipar os volumes', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'ES-02', 'Ajudante de carga e descarga', 1, 'nao'),
  ('Estoki', 'ES-04', 'Triar e fazer o controle de qualidade do lote', 2, 2, 1, 2, 1, false, false, true, 'time', 480, 'ES-04', 'Estoque e Triagem', 5, 'sim'),
  ('Estoki', 'ES-06', 'Amostragem na triagem', 0, 0, 0, 0, 0, false, false, true, 'time', NULL, 'ES-06', 'Especialista de Triagem', 1, 'nao'),
  ('Estoki', 'ES-09', 'Decidir troca ou conserto das reprovadas', 2, 2, 1, 2, 1, false, false, true, 'pessoa', NULL, 'ES-09', 'Coord. de Compras', 5, 'nao'),
  ('Estoki', 'ES-10', 'Conferir pedido completo e separar volumes', 2, 1, 2, 1, 1, false, false, true, 'pessoa', 1440, 'ES-10', 'Expedicao - Saida', 4, 'sim'),
  ('Estoki', 'ES-11', 'Recontar quando a contagem nao bate', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ES-11', 'Expedicao - Saida', 1, 'nao'),
  ('Estoki', 'ES-13', 'Despachar o pedido', 2, 1, 2, 1, 2, false, false, true, 'pessoa', NULL, 'ES-13', 'Expedicao - Saida', 5, 'sim'),
  ('Estoki', 'ES-15', 'Bipe na coleta', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ES-15', 'Expedicao - Saida', 1, 'nao')
) AS v(sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa o
                     WHERE o.sistema = v.sistema AND o.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.sistema::text, v.tipo::text, v.rotulo::text, v.nota_data::smallint, v.nota_dinheiro::smallint, v.nota_cliente::smallint,
       v.nota_cascata::smallint, v.nota_irreversivel::smallint, v.conta_na_mae, v.ajuste_resposta_rapida,
       v.aceita_bonus_antecipacao, v.pontua_por::text,
       v.prazo_minutos::integer, v.codigo::text, v.cargo::text, v.dano_tipico::smallint, v.causa_externa::text
FROM (VALUES
  ('Logistica', 'LO-01', 'Definir a data-limite de despacho', 2, 0, 1, 2, 0, false, false, true, 'pessoa', 480, 'LO-01', 'Logistica', 3, 'nao'),
  ('Logistica', 'LO-02', 'Planejar a coleta (modal)', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'LO-02', 'Logistica', 3, 'sim'),
  ('Logistica', 'LO-03', 'Programar a expedicao (frete, coleta, romaneio)', 2, 1, 2, 1, 0, false, false, true, 'pessoa', 1440, 'LO-03', 'Logistica', 4, 'nao'),
  ('Logistica', 'LO-05', 'Escolher transporte quando nenhuma opcao atende', 2, 2, 2, 1, 0, false, false, true, 'pessoa', NULL, 'LO-05', 'Logistica', 4, 'sim'),
  ('Logistica', 'LO-07', 'Conferir volumes na coleta', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'LO-07', 'Logistica / motorista', 1, 'nao'),
  ('Logistica', 'LO-08', 'Tratar entrega atrasada em transito', 2, 1, 2, 0, 1, false, false, true, 'pessoa', NULL, 'LO-08', 'Logistica', 4, 'sim'),
  ('Logistica', 'LO-10', 'Tratar fatura de frete diferente da cotacao', 0, 1, 0, 1, 0, false, false, true, 'pessoa', NULL, 'LO-10', 'Logistica', 2, 'nao'),
  ('Logistica', 'LO-11', 'Contratar e acompanhar o transporte', 2, 1, 2, 1, 1, false, false, true, 'pessoa', NULL, 'LO-11', 'Logistica', 4, 'sim'),
  ('Logistica', 'LA-03', 'Tratar corrida parada ou fora de rota', 2, 1, 1, 0, 1, false, false, true, 'pessoa', NULL, 'LA-03', 'Logistica', 3, 'sim')
) AS v(sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa o
                     WHERE o.sistema = v.sistema AND o.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.sistema::text, v.tipo::text, v.rotulo::text, v.nota_data::smallint, v.nota_dinheiro::smallint, v.nota_cliente::smallint,
       v.nota_cascata::smallint, v.nota_irreversivel::smallint, v.conta_na_mae, v.ajuste_resposta_rapida,
       v.aceita_bonus_antecipacao, v.pontua_por::text,
       v.prazo_minutos::integer, v.codigo::text, v.cargo::text, v.dano_tipico::smallint, v.causa_externa::text
FROM (VALUES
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
) AS v(sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa o
                     WHERE o.sistema = v.sistema AND o.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.sistema::text, v.tipo::text, v.rotulo::text, v.nota_data::smallint, v.nota_dinheiro::smallint, v.nota_cliente::smallint,
       v.nota_cascata::smallint, v.nota_irreversivel::smallint, v.conta_na_mae, v.ajuste_resposta_rapida,
       v.aceita_bonus_antecipacao, v.pontua_por::text,
       v.prazo_minutos::integer, v.codigo::text, v.cargo::text, v.dano_tipico::smallint, v.causa_externa::text
FROM (VALUES
  ('Singu', 'SI-04', 'Decidir a homologacao do fornecedor', 1, 2, 0, 1, 1, false, false, true, 'pessoa', NULL, 'SI-04', 'Coord. de Compras ou Direcao', 3, 'sim'),
  ('Singu', 'SI-05', 'Video na troca de chave PIX', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'SI-05', 'A confirmar', 1, 'nao'),
  ('Singu', 'SI-07', 'Proteger cliente da carteira', 0, 2, 1, 0, 1, false, false, true, 'pessoa', NULL, 'SI-07', 'Closer', 3, 'nao')
) AS v(sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa o
                     WHERE o.sistema = v.sistema AND o.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.sistema::text, v.tipo::text, v.rotulo::text, v.nota_data::smallint, v.nota_dinheiro::smallint, v.nota_cliente::smallint,
       v.nota_cascata::smallint, v.nota_irreversivel::smallint, v.conta_na_mae, v.ajuste_resposta_rapida,
       v.aceita_bonus_antecipacao, v.pontua_por::text,
       v.prazo_minutos::integer, v.codigo::text, v.cargo::text, v.dano_tipico::smallint, v.causa_externa::text
FROM (VALUES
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
) AS v(sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa o
                     WHERE o.sistema = v.sistema AND o.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.sistema::text, v.tipo::text, v.rotulo::text, v.nota_data::smallint, v.nota_dinheiro::smallint, v.nota_cliente::smallint,
       v.nota_cascata::smallint, v.nota_irreversivel::smallint, v.conta_na_mae, v.ajuste_resposta_rapida,
       v.aceita_bonus_antecipacao, v.pontua_por::text,
       v.prazo_minutos::integer, v.codigo::text, v.cargo::text, v.dano_tipico::smallint, v.causa_externa::text
FROM (VALUES
  ('Zapp', 'ZA-03', 'Promessa da conversa vira tarefa', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-03', 'Quem recebe', 1, 'nao'),
  ('Zapp', 'ZA-04', 'Pode fechar no WhatsApp', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-04', 'Vendedor', 1, 'nao'),
  ('Zapp', 'ZA-05', 'Conversa parada encerrada', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'ZA-05', 'Atendente', 1, 'nao')
) AS v(sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa o
                     WHERE o.sistema = v.sistema AND o.codigo = v.codigo);

INSERT INTO public.pesos_tarefa (sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
SELECT v.sistema::text, v.tipo::text, v.rotulo::text, v.nota_data::smallint, v.nota_dinheiro::smallint, v.nota_cliente::smallint,
       v.nota_cascata::smallint, v.nota_irreversivel::smallint, v.conta_na_mae, v.ajuste_resposta_rapida,
       v.aceita_bonus_antecipacao, v.pontua_por::text,
       v.prazo_minutos::integer, v.codigo::text, v.cargo::text, v.dano_tipico::smallint, v.causa_externa::text
FROM (VALUES
  ('Transversal', 'X-01', 'Definir responsavel para papel sem ocupante', 2, 0, 0, 2, 0, false, false, true, 'pessoa', 240, 'X-01', 'Coordenador do time', 3, 'sim'),
  ('Transversal', 'X-02', 'Tratar robo parado', 2, 1, 0, 2, 0, false, false, true, 'pessoa', 240, 'X-02', 'Coordenador do time', 3, 'parcial'),
  ('Transversal', 'X-04', 'Tarefa pedida por outro sistema', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-04', 'Quem recebe', 1, 'nao'),
  ('Transversal', 'X-05', 'Tarefa filha replicada para outro time', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-05', 'Quem recebe', 1, 'sim'),
  ('Transversal', 'X-06', 'Tarefa avulsa atribuida', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-06', 'Quem recebe', 1, 'nao'),
  ('Transversal', 'X-07', 'Tarefa recorrente do cargo', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-07', 'O cargo', 1, 'nao'),
  ('Transversal', 'X-08', 'Desbloquear trava de negocio', 0, 0, 0, 0, 0, false, false, true, 'pessoa', NULL, 'X-08', 'Quem resolve', 1, 'nao')
) AS v(sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos, codigo, cargo, dano_tipico, causa_externa)
WHERE NOT EXISTS (SELECT 1 FROM public.pesos_tarefa o
                     WHERE o.sistema = v.sistema AND o.codigo = v.codigo);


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

REVOKE ALL ON FUNCTION public.estornar_ganho_da_tarefa(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.estornar_ganho_da_tarefa(uuid, text, text) TO authenticated;

-- Devolve o gatilho de guarda exatamente como estava: ligado, disparando por linha.
DO $guarda_dentro$
DECLARE
  v_nome text;
  v_modo "char";
BEGIN
  SELECT tgname INTO v_nome FROM pg_trigger
   WHERE tgrelid = 'public.pesos_tarefa'::regclass
     AND tgname IN ('pesos_tarefa_antes_de_gravar', 'pesos_tarefa_guarda')
   ORDER BY (tgname = 'pesos_tarefa_antes_de_gravar') DESC LIMIT 1;
  IF v_nome IS NULL THEN
    RAISE EXCEPTION 'o gatilho de guarda de pesos_tarefa sumiu durante a correcao';
  END IF;
  EXECUTE format('ALTER TABLE public.pesos_tarefa ENABLE TRIGGER %I', v_nome);
  SELECT tgenabled INTO v_modo FROM pg_trigger
   WHERE tgrelid = 'public.pesos_tarefa'::regclass AND tgname = v_nome;
  IF v_modo <> 'O' THEN
    RAISE EXCEPTION 'gatilho % voltou como % e nao ligado (O)', v_nome, v_modo;
  END IF;
  RAISE NOTICE 'guarda de pesos religado: % (%).', v_nome, v_modo;
END
$guarda_dentro$;

COMMIT;
