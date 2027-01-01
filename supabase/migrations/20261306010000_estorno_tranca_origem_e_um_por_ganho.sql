-- E456 (2.7): estorno do ganho quando a tarefa reabre.
--
-- Contrato (conferencia do #1272, itens 3 e 5):
--   1. O ganho de origem e' trancado enquanto o estorno e' gravado. Duas chamadas
--      ao mesmo tempo para o mesmo ganho fazem a segunda esperar a primeira; quando
--      ela volta, o ganho ja tem estorno e a chamada devolve estornado=false, sem
--      lancar nada. O mesmo ganho nunca e' descontado duas vezes.
--   2. Um ganho recebe no maximo um estorno. O indice unico em estorna_id e' a cerca
--      estrutural: mesmo por outro caminho, o banco nao aceita o segundo estorno do
--      mesmo ganho. O tipo gravado continua 'estorno_ganho' e o vinculo e' o
--      estorna_id (o formato de sempre: o ganho antigo fica, o estorno e' linha nova).
--   3. Chamar de novo com o saldo de ganhos ja estornado devolve estornado=false e
--      o motivo 'nenhum ganho sem estorno para este tipo', como antes. A funcao
--      nao muda de assinatura (uuid, text, text) nem de permissoes.
--   4. O estorno copia o vale_de_verdade do ganho de origem: se o ganho abatia o
--      saldo de verdade, o estorno tambem abate. Hoje todo ganho nasce false
--      (simulacao); quando a fase de perdas for liberada o estorno ja' acompanha.
--
-- A cerca unica vale para qualquer estorna_id e qualquer tipo de lancamento: um
-- mesmo lancamento nao pode ser estornado duas vezes.
--
-- Idempotente: CREATE UNIQUE INDEX IF NOT EXISTS, CREATE OR REPLACE FUNCTION e
-- COMMENT ON podem rodar de novo sem efeito.

CREATE UNIQUE INDEX IF NOT EXISTS extrato_pontos_um_estorno_por_origem
  ON public.extrato_pontos (estorna_id)
  WHERE estorna_id IS NOT NULL;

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
  v_vale boolean;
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

  -- A linha de origem fica trancada ate o COMMIT (FOR UPDATE). Quem chega depois
  -- espera a tranca; a leitura com a visao nova da transacao confere de novo o
  -- NOT EXISTS logo abaixo, antes de gravar qualquer coisa.
  SELECT id, pontos, vale_de_verdade INTO v_origem, v_valor, v_vale
  FROM public.extrato_pontos
  WHERE user_id = p_user_id
    AND tipo = p_tipo
    AND pontos > 0
    AND NOT EXISTS (SELECT 1 FROM public.extrato_pontos e2 WHERE e2.estorna_id = extrato_pontos.id)
  ORDER BY criado_em DESC
  LIMIT 1
  FOR UPDATE;

  IF v_origem IS NULL THEN
    RETURN jsonb_build_object('estornado', false, 'motivo', 'nenhum ganho sem estorno para este tipo');
  END IF;
  -- Depois de esperar a tranca, le de novo com a visao nova da transacao: se outra
  -- chamada estornou este ganho enquanto esperavamos, o NOT EXISTS aqui ja o ve.
  IF EXISTS (SELECT 1 FROM public.extrato_pontos e2 WHERE e2.estorna_id = v_origem) THEN
    RETURN jsonb_build_object('estornado', false, 'motivo', 'ganho ja estornado');
  END IF;

  INSERT INTO public.extrato_pontos (user_id, tipo, pontos, estorna_id, vale_de_verdade, explicacao)
  VALUES (p_user_id, 'estorno_ganho', -v_valor, v_origem, v_vale,
          'Tarefa reaberta: estorno do ganho de ' || p_tipo || '. Motivo: ' || btrim(p_motivo))
  RETURNING id INTO v_novo;

  RETURN jsonb_build_object(
    'estornado', true, 'lancamento_id', v_novo,
    'origem_id', v_origem, 'pontos', -v_valor);
END;
$fn$;

REVOKE ALL ON FUNCTION public.estornar_ganho_da_tarefa(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.estornar_ganho_da_tarefa(uuid, text, text) TO authenticated;

COMMENT ON FUNCTION public.estornar_ganho_da_tarefa(uuid, text, text) IS
  'E456 (2.7): estorno do ganho quando a tarefa reabre. Tranca o ganho de origem (FOR UPDATE), grava no maximo um estorno por ganho (indice unico em estorna_id) e copia o vale_de_verdade da origem. Devolve estornado=false quando nao ha ganho sem estorno para o tipo.';
