CREATE OR REPLACE FUNCTION public.cadastrar_peso_tarefa(p_sistema text, p_tipo text, p_rotulo text, p_nota_data smallint DEFAULT 0, p_nota_dinheiro smallint DEFAULT 0, p_nota_cliente smallint DEFAULT 0, p_nota_cascata smallint DEFAULT 0, p_nota_irreversivel smallint DEFAULT 0, p_conta_na_mae boolean DEFAULT false, p_ajuste_resposta_rapida boolean DEFAULT false, p_aceita_bonus_antecipacao boolean DEFAULT true, p_pontua_por text DEFAULT 'pessoa'::text, p_prazo_minutos integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_linha public.pesos_tarefa%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para cadastrar peso de tarefa' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_role(v_uid, 'admin') AND NOT public.has_role(v_uid, 'manager') THEN
    RAISE EXCEPTION 'somente admin ou gestor cadastra peso de tarefa' USING ERRCODE = '42501';
  END IF;
  IF btrim(COALESCE(p_sistema, '')) = '' OR btrim(COALESCE(p_tipo, '')) = '' THEN
    RAISE EXCEPTION 'sistema e tipo sao obrigatorios' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.pesos_tarefa (
    sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente,
    nota_cascata, nota_irreversivel, conta_na_mae, ajuste_resposta_rapida,
    aceita_bonus_antecipacao, pontua_por, prazo_minutos, atualizado_por
  ) VALUES (
    btrim(p_sistema), btrim(p_tipo), COALESCE(NULLIF(btrim(p_rotulo), ''), p_tipo),
    COALESCE(p_nota_data, 0), COALESCE(p_nota_dinheiro, 0), COALESCE(p_nota_cliente, 0),
    COALESCE(p_nota_cascata, 0), COALESCE(p_nota_irreversivel, 0),
    COALESCE(p_conta_na_mae, false), COALESCE(p_ajuste_resposta_rapida, false),
    COALESCE(p_aceita_bonus_antecipacao, true),
    CASE WHEN p_pontua_por IN ('pessoa', 'time') THEN p_pontua_por ELSE 'pessoa' END,
    p_prazo_minutos, v_uid
  )
  RETURNING * INTO v_linha;

  RETURN jsonb_build_object(
    'id', v_linha.id,
    'sistema', v_linha.sistema,
    'tipo', v_linha.tipo,
    'peso', public.peso_do_caso(v_linha),
    'valor_pontos', public.peso_do_caso(v_linha) * 10,
    'vigente_de', v_linha.vigente_de
  );
END;
$function$
