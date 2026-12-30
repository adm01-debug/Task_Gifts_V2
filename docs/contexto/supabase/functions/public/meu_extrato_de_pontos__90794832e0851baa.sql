CREATE OR REPLACE FUNCTION public.meu_extrato_de_pontos(p_dias integer DEFAULT 60)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_ganhos integer;
  v_perdas_simuladas integer;
  v_perdas_reais integer;
  v_itens jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para ver o extrato' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(SUM(pontos) FILTER (WHERE pontos > 0), 0),
         COALESCE(SUM(-pontos) FILTER (WHERE pontos < 0 AND NOT vale_de_verdade), 0),
         COALESCE(SUM(-pontos) FILTER (WHERE pontos < 0 AND vale_de_verdade), 0)
    INTO v_ganhos, v_perdas_simuladas, v_perdas_reais
  FROM public.extrato_pontos
  WHERE user_id = v_uid
    AND criado_em >= now() - (GREATEST(1, LEAST(COALESCE(p_dias, 60), 365)) || ' days')::interval;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id', e.id, 'tipo', e.tipo, 'pontos', e.pontos,
           'simulacao', NOT e.vale_de_verdade,
           'explicacao', e.explicacao, 'conta', e.conta_aberta,
           'cortado_pelo_teto', e.pontos_cortados_pelo_teto,
           'estorna_id', e.estorna_id, 'criado_em', e.criado_em
         ) ORDER BY e.criado_em DESC), '[]'::jsonb)
    INTO v_itens
  FROM (
    SELECT * FROM public.extrato_pontos
    WHERE user_id = v_uid
    ORDER BY criado_em DESC
    LIMIT 100
  ) e;

  RETURN jsonb_build_object(
    'saldo_periodo', v_ganhos - v_perdas_reais,
    'ganhos', v_ganhos,
    'perdas_reais', v_perdas_reais,
    'perdas_simuladas', v_perdas_simuladas,
    'perdas_valendo', EXISTS (SELECT 1 FROM public.extrato_pontos WHERE user_id = v_uid AND vale_de_verdade),
    'itens', v_itens
  );
END;
$function$
