CREATE OR REPLACE FUNCTION public.estornar_ganho_da_tarefa(p_user_id uuid, p_tipo text, p_motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
