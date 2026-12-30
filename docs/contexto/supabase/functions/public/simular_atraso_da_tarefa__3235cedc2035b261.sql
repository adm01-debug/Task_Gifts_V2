CREATE OR REPLACE FUNCTION public.simular_atraso_da_tarefa(p_sistema text, p_tipo text, p_horas_uteis numeric, p_dano smallint DEFAULT 0, p_grau text DEFAULT 'G1'::text, p_circunstancia numeric DEFAULT 1, p_ganho_no_mes integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  v_linha public.pesos_tarefa%ROWTYPE;
  v_peso integer;
  v_valor integer;
  v_tempo numeric;
  v_dano numeric;
  v_natureza numeric;
  v_circ numeric;
  v_bruto numeric;
  v_teto numeric;
  v_aplicado numeric;
BEGIN
  SELECT * INTO v_linha
  FROM public.pesos_tarefa
  WHERE sistema = p_sistema AND tipo = p_tipo
  ORDER BY vigente_de DESC
  LIMIT 1;

  -- Tipo novo sem peso cadastrado entra com peso 2 e precisa gerar aviso
  -- "tipo sem peso definido" - nunca fica valendo zero em silencio (§5.1).
  v_peso := CASE WHEN v_linha.id IS NULL THEN 2 ELSE public.peso_do_caso(v_linha) END;
  v_valor := v_peso * 10;
  v_tempo := public.atraso_do_dia_util(
               p_horas_uteis,
               COALESCE(v_linha.ajuste_resposta_rapida, false),
               CASE WHEN v_linha.prazo_minutos IS NOT NULL THEN v_linha.prazo_minutos / 60.0 END);
  v_dano := public.fator_do_dano(p_dano);
  v_natureza := public.fator_da_natureza(p_grau);
  v_circ := LEAST(1.5, GREATEST(0.25, COALESCE(p_circunstancia, 1)));

  -- Tarefa que conta dentro de outra nao responde sozinha.
  v_bruto := CASE WHEN v_peso = 0 THEN 0
                  ELSE ROUND(v_valor * v_tempo * v_dano * v_natureza * v_circ) END;

  v_teto := CASE
              WHEN p_grau = 'G0' THEN 0
              WHEN p_grau = 'G1' THEN 2 * v_valor
              WHEN p_grau = 'G4' THEN v_bruto
              ELSE 5 * v_valor
            END;

  v_aplicado := LEAST(v_bruto, v_teto);
  -- Teto do mes: perdas G1+G2 ate 30% do ganho no mes, ou 100 pontos.
  IF p_grau IN ('G1', 'G2a', 'G2b', 'G2c') THEN
    v_aplicado := LEAST(v_aplicado, GREATEST(100, ROUND(COALESCE(p_ganho_no_mes, 0) * 0.30)));
  END IF;

  RETURN jsonb_build_object(
    'peso', v_peso,
    'tipo_sem_peso', v_linha.id IS NULL,
    'valor_pontos', v_valor,
    'fator_tempo', v_tempo,
    'fator_dano', v_dano,
    'fator_natureza', v_natureza,
    'fator_circunstancia', v_circ,
    'perda_bruta', v_bruto,
    'perda_aplicada', v_aplicado,
    'perda_cortada_pelo_teto', GREATEST(0, v_bruto - v_aplicado)
  );
END;
$function$
