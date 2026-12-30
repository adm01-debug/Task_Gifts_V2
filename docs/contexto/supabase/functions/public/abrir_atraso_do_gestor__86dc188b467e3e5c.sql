CREATE OR REPLACE FUNCTION public.abrir_atraso_do_gestor(p_sistema text, p_tipo text, p_tarefa_dono_id uuid, p_user_id uuid, p_titulo text, p_horas_uteis numeric, p_dano smallint DEFAULT 0, p_origem text DEFAULT 'medido'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_sim jsonb;
  v_id uuid;
  v_ganho integer;
  v_peso_linha_id uuid;
BEGIN
  IF p_tarefa_dono_id IS NULL THEN
    RAISE EXCEPTION 'tarefa_dono_id obrigatorio' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(SUM(pontos), 0) INTO v_ganho
  FROM public.extrato_pontos
  WHERE user_id = p_user_id AND pontos > 0
    AND criado_em >= date_trunc('month', now());

  v_sim := public.simular_atraso_da_tarefa(p_sistema, p_tipo, p_horas_uteis, p_dano, 'G1', 1, v_ganho);

  SELECT id INTO v_peso_linha_id
  FROM public.pesos_tarefa
  WHERE sistema = p_sistema AND tipo = p_tipo
  ORDER BY vigente_de DESC
  LIMIT 1;

  INSERT INTO public.atraso_pendente_do_gestor (
    sistema, tipo, tarefa_dono_id, user_id, titulo, peso_tarefa_id, peso, valor_pontos,
    atraso_horas_uteis, dias_uteis_atraso, fator_tempo, dano, natureza,
    origem_atraso, grau_decidido
  ) VALUES (
    p_sistema, p_tipo, p_tarefa_dono_id, p_user_id, p_titulo, v_peso_linha_id,
    (v_sim ->> 'peso')::integer, (v_sim ->> 'valor_pontos')::integer,
    COALESCE(p_horas_uteis, 0),
    floor(COALESCE(p_horas_uteis, 0) / 10)::integer,
    (v_sim ->> 'fator_tempo')::numeric, COALESCE(p_dano, 0),
    CASE WHEN p_origem = 'causa_externa' THEN 0 ELSE 1 END,
    CASE WHEN p_origem IN ('medido', 'herdado', 'causa_externa', 'aguardando') THEN p_origem ELSE 'medido' END,
    -- O sistema sozinho nunca passa de atraso simples; causa externa ja chega
    -- decidida como G0 (nao conta contra ninguem).
    CASE WHEN p_origem = 'causa_externa' THEN 'G0' ELSE 'G1' END
  )
  ON CONFLICT (sistema, tarefa_dono_id) WHERE tarefa_dono_id IS NOT NULL
  DO UPDATE SET
    atraso_horas_uteis = GREATEST(public.atraso_pendente_do_gestor.atraso_horas_uteis, EXCLUDED.atraso_horas_uteis),
    dias_uteis_atraso = GREATEST(public.atraso_pendente_do_gestor.dias_uteis_atraso, EXCLUDED.dias_uteis_atraso),
    fator_tempo = GREATEST(public.atraso_pendente_do_gestor.fator_tempo, EXCLUDED.fator_tempo),
    dano = GREATEST(public.atraso_pendente_do_gestor.dano, EXCLUDED.dano)
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('id', v_id, 'conta', v_sim);
END;
$function$
