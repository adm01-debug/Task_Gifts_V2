CREATE OR REPLACE FUNCTION public.classificar_atraso_da_tarefa(p_atraso_id uuid, p_grau text, p_motivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_linha public.atraso_pendente_do_gestor%ROWTYPE;
  v_sim jsonb;
  v_ganho integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para classificar atraso' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_role(v_uid, 'admin') AND NOT public.has_role(v_uid, 'manager') THEN
    RAISE EXCEPTION 'somente admin ou gestor classifica atraso' USING ERRCODE = '42501';
  END IF;
  IF p_grau NOT IN ('G0', 'G1', 'G2a', 'G2b', 'G2c', 'G3', 'G4') THEN
    RAISE EXCEPTION 'grau invalido: use G0, G1, G2a, G2b, G2c, G3 ou G4' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_linha FROM public.atraso_pendente_do_gestor WHERE id = p_atraso_id;
  IF v_linha.id IS NULL THEN
    RAISE EXCEPTION 'atraso nao encontrado' USING ERRCODE = 'P0002';
  END IF;
  -- G3 e G4 exigem motivo escrito: o caso sai do jogo e vira apuracao.
  IF p_grau IN ('G3', 'G4') AND btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'reincidencia e caso intencional exigem motivo escrito' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(SUM(pontos), 0) INTO v_ganho
  FROM public.extrato_pontos
  WHERE user_id = v_linha.user_id AND pontos > 0
    AND criado_em >= date_trunc('month', now());

  v_sim := public.simular_atraso_da_tarefa(
             v_linha.sistema, v_linha.tipo, v_linha.atraso_horas_uteis,
             v_linha.dano, p_grau, v_linha.circunstancia, v_ganho);

  UPDATE public.atraso_pendente_do_gestor
  SET grau_decidido = p_grau,
      natureza = CASE p_grau
                   WHEN 'G0' THEN 0 WHEN 'G1' THEN 1 WHEN 'G2a' THEN 2
                   WHEN 'G2b' THEN 2 WHEN 'G2c' THEN 2 WHEN 'G3' THEN 3 ELSE 4 END,
      decidido_em = now(),
      decidido_por = v_uid,
      motivo = COALESCE(NULLIF(btrim(p_motivo), ''), motivo)
  WHERE id = p_atraso_id;

  -- G0 nao gera lancamento: causa externa nao conta contra ninguem. Os demais
  -- entram no extrato como simulacao enquanto a fase de perdas nao for liberada.
  IF p_grau <> 'G0' AND (v_sim ->> 'perda_aplicada')::integer > 0 THEN
    INSERT INTO public.extrato_pontos (
      user_id, tipo, pontos, atraso_id, pontos_brutos,
      pontos_cortados_pelo_teto, vale_de_verdade, explicacao, conta_aberta
    ) VALUES (
      v_linha.user_id,
      'atraso',
      -(v_sim ->> 'perda_aplicada')::integer,
      p_atraso_id,
      (v_sim ->> 'perda_bruta')::integer,
      (v_sim ->> 'perda_cortada_pelo_teto')::integer,
      false,
      'Atraso de ' || v_linha.atraso_horas_uteis || ' hora(s) util(eis) em '
        || COALESCE(v_linha.titulo, v_linha.tipo) || ' (' || p_grau || '). Simulacao: nao abate saldo ate a liberacao da fase de perdas.',
      v_sim
    );
  END IF;

  RETURN jsonb_build_object('id', p_atraso_id, 'grau', p_grau, 'conta', v_sim,
                            'simulado', p_grau <> 'G0', 'vale_de_verdade', false);
END;
$function$
