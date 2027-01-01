-- Desfaz a 20261306010000_estorno_tranca_origem_e_um_por_ganho.
-- Devolve o estorno ao corpo da 20261304091100 (sem tranca, sem copiar o vale) e
-- retira a cerca unica. Nada e' apagado: o historico de estornos fica como esta.
-- Idempotente. Quem executa usa: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>.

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

COMMENT ON FUNCTION public.estornar_ganho_da_tarefa(uuid, text, text) IS NULL;

DROP INDEX IF EXISTS public.extrato_pontos_um_estorno_por_origem;
