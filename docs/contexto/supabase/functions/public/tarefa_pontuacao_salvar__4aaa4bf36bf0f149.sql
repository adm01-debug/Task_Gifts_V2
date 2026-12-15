CREATE OR REPLACE FUNCTION public.tarefa_pontuacao_salvar(p_xp_padrao integer, p_coins_padrao integer, p_xp_por_hora_util_atraso integer, p_bonus_antecipacao_percent integer, p_percentual_xp_em_atraso integer, p_percentual_moedas_em_atraso integer)
 RETURNS tarefa_pontuacao_config
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_linha public.tarefa_pontuacao_config;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')
  ) THEN
    RAISE EXCEPTION 'somente admin ou manager altera a pontuacao de tarefas'
      USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.tarefa_pontuacao_config AS c (
    id, xp_padrao, coins_padrao, xp_por_hora_util_atraso, bonus_antecipacao_percent,
    percentual_xp_em_atraso, percentual_moedas_em_atraso,
    atualizado_em, atualizado_por
  ) VALUES (
    true, p_xp_padrao, p_coins_padrao, p_xp_por_hora_util_atraso, p_bonus_antecipacao_percent,
    p_percentual_xp_em_atraso, p_percentual_moedas_em_atraso,
    now(), auth.uid()
  )
  ON CONFLICT (id) DO UPDATE
    SET xp_padrao = EXCLUDED.xp_padrao,
        coins_padrao = EXCLUDED.coins_padrao,
        xp_por_hora_util_atraso = EXCLUDED.xp_por_hora_util_atraso,
        bonus_antecipacao_percent = EXCLUDED.bonus_antecipacao_percent,
        percentual_xp_em_atraso = EXCLUDED.percentual_xp_em_atraso,
        percentual_moedas_em_atraso = EXCLUDED.percentual_moedas_em_atraso,
        atualizado_em = now(),
        atualizado_por = auth.uid()
  RETURNING * INTO v_linha;
  RETURN v_linha;
END;
$function$
