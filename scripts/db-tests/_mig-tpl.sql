-- E456: o evento do kit abre e devolve o rito do atraso.
--
-- Ate aqui o receptor (`20261294000000`) so descontava XP no `tarefa.atrasada`:
-- o dossie do rito (`atraso_pendente_do_gestor`) nunca nascia pelo caminho real
-- do kit, e o `tarefa.reaberta` nao devolvia a perda proposta. Esta migration
-- liga os dois sem mexer na conta de XP que ja roda em producao.
--
-- Regras:
--   tarefa.atrasada   abre/atualiza o dossie (`abrir_atraso_do_gestor`). Se o
--                     dossie ainda esta em `proposta` e ainda nao ouviu ninguem,
--                     a pessoa esta vendo a proposta: marca `manifestado_em`
--                     (o sistema contou o atraso pelo evento), senao a regra de
--                     ouvida travaria a decisao do proprio gestor. Dossie ja
--                     em ouvida/decidido nao e tocado.
--   tarefa.reaberta   devolve a perda proposta e ainda nao decidida daquela
--                     tarefa (`estornar_perda_do_atraso`). Dossie decidido
--                     fica como esta: decisao de grau nao se desfaz por evento.
-- Falha aqui nao derruba o evento: o efeito do XP ja foi aplicado e volta no
-- JSON o motivo (`rito_erro`).

BEGIN;

CREATE OR REPLACE FUNCTION public.aplicar_evento_tarefa(
  p_evento_id uuid,
  p_tipo text,
  p_origem text,
  p_ocorrido_em timestamptz,
  p_ids jsonb,
  p_dados jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_dono uuid;
  v_versao integer;
  v_versao_aplicada integer;
  v_task public.external_tasks%ROWTYPE;
  v_cfg public.tarefa_pontuacao_config%ROWTYPE;
  v_origem_tarefa text;
  v_origem_efetiva text;
  v_sistema text;
  v_titulo text;
  v_prazo timestamptz;
  v_colab uuid;
  v_user uuid;
  v_horas numeric;
  v_dias integer;
  v_dia date;
  v_xp integer;
  v_coins integer;
  v_bonus integer;
  v_grant jsonb;
  v_ja bigint;
  v_efeito jsonb;
  v_estado text;
  v_rito jsonb;
  v_atraso_id uuid;
  v_dano smallint := 0;
BEGIN
  v_dono := NULLIF(p_ids ->> 'tarefa_dono_id', '')::uuid;
  v_versao := NULLIF(p_dados ->> 'versao_dono', '')::integer;

  -- Trava 1: reentrega do mesmo evento nao aplica nada.
  INSERT INTO public.evento_inbox AS ei (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (p_evento_id, p_tipo, p_origem, p_ocorrido_em,
          COALESCE(p_ids, '{}'::jsonb), COALESCE(p_dados, '{}'::jsonb))
  ON CONFLICT (evento_id) DO NOTHING;
  GET DIAGNOSTICS v_ja = ROW_COUNT;
  IF v_ja = 0 THEN
    RETURN jsonb_build_object('aplicado', false, 'motivo', 'repetido', 'tipo', p_tipo);
  END IF;

  IF p_tipo NOT IN ('tarefa.criada', 'tarefa.concluida', 'tarefa.cancelada',
                    'tarefa.reaberta', 'tarefa.atrasada') THEN
    RETURN jsonb_build_object('aplicado', false, 'motivo', 'ignorado', 'tipo', p_tipo);
  END IF;

  IF v_dono IS NULL OR v_versao IS NULL THEN
    RAISE EXCEPTION 'envelope sem ids.tarefa_dono_id ou dados.versao_dono'
      USING ERRCODE = '22023';
  END IF;

  -- Trava 3: ordem por versao_dono. Descarta so versao MENOR que a aplicada
  -- (`<`, nao `<=`): reemitir a mesma versao com o MESMO evento cai na trava 1
  -- por `evento_id`; reemitir a mesma versao com evento NOVO e fato novo e vale.
  --
  -- `tarefa.atrasada` fica FORA desta trava: a penalidade e diaria e o dono nao
  -- incrementa `versao_dono` para marcar atraso, entao comparar versao
  -- descartaria o atraso de amanha. O dedupe dela e pela chave do dia
  -- (`tarefa_penalidade_aplicada` PK (tarefa_dono_id, dia)).
  IF p_tipo <> 'tarefa.atrasada' THEN
    SELECT e.versao_aplicada, e.ultimo_tipo INTO v_versao_aplicada, v_estado
      FROM public.tarefa_evento_estado e
     WHERE e.tarefa_dono_id = v_dono;

    IF v_versao_aplicada IS NOT NULL AND v_versao < v_versao_aplicada THEN
      RETURN jsonb_build_object(
        'aplicado', false, 'motivo', 'fora_de_ordem', 'tipo', p_tipo,
        'versao_dono', v_versao, 'versao_aplicada', v_versao_aplicada);
    END IF;
  END IF;

  SELECT * INTO v_cfg FROM public.tarefa_pontuacao_config WHERE id;
  IF v_cfg.id IS NULL THEN
    v_cfg.id := true;
    v_cfg.xp_padrao := 50;
    v_cfg.coins_padrao := 25;
    v_cfg.xp_por_hora_util_atraso := 10;
    v_cfg.bonus_antecipacao_percent := 10;
    v_cfg.percentual_xp_em_atraso := 100;
    v_cfg.percentual_moedas_em_atraso := 50;
  END IF;

  v_origem_tarefa := NULLIF(p_dados ->> 'origem', '');
  v_sistema := COALESCE(NULLIF(p_dados ->> 'sistema_dono', ''), NULLIF(p_origem, ''), 'promo-tarefas');
  v_titulo := COALESCE(NULLIF(p_dados ->> 'titulo', ''), 'Tarefa');
  v_prazo := NULLIF(p_dados ->> 'prazo', '')::timestamptz;
  v_colab := NULLIF(COALESCE(p_ids ->> 'dp_colaborador_id',
                             p_dados ->> 'responsavel_colaborador_id'), '')::uuid;
  v_horas := NULLIF(p_dados ->> 'atraso_horas_uteis', '')::numeric;
  v_dias := NULLIF(p_dados ->> 'dias_uteis_atraso', '')::integer;

  -- A linha existente manda no responsavel: se ja foi vinculada, nao troca.
  SELECT * INTO v_task
    FROM public.external_tasks et
   WHERE et.tarefa_dono_id = v_dono
   FOR UPDATE;

  v_user := COALESCE(v_task.assignee_user_id, v_task.user_id);

  -- O `dp_colaborador_id` vem do Departamento Pessoal e o id de la nao e o id do
  -- perfil daqui: o de-para vive em `colaborador_vinculo`. Tentar o id direto
  -- antes e barato e cobre o caso de os dois bancos usarem o mesmo uuid.
  IF v_user IS NULL AND v_colab IS NOT NULL THEN
    SELECT pr.id INTO v_user FROM public.profiles pr WHERE pr.id = v_colab LIMIT 1;
    IF v_user IS NULL THEN
      SELECT cv.user_id INTO v_user
        FROM public.colaborador_vinculo cv
       WHERE cv.dp_colaborador_id = v_colab
       LIMIT 1;
    END IF;
  END IF;

  -- Garante a linha: `tarefa.criada` nao chega a este sistema pelo contrato,
  -- entao a primeira noticia de uma tarefa pode ser a conclusao ou o atraso.
  IF v_task.id IS NULL THEN
    -- `user_email` e NOT NULL na tabela da main: vem do perfil vinculado.
    INSERT INTO public.external_tasks (
      external_system, external_id, title, description, category, priority,
      status, xp_reward, coin_reward, deadline_at, user_email,
      user_id, assignee_user_id, tarefa_dono_id, versao_dono, origem_tarefa,
      metadata, last_event, last_evento_id
    ) VALUES (
      v_sistema, v_dono::text, v_titulo, NULL, 'tarefa_externa', 'medium',
      'pending', v_cfg.xp_padrao, v_cfg.coins_padrao, v_prazo,
      COALESCE((SELECT pr.email FROM public.profiles pr WHERE pr.id = v_user), ''),
      v_user, v_user, v_dono, v_versao, v_origem_tarefa,
      jsonb_build_object('aberta_pelo_receptor', p_tipo), p_tipo, p_evento_id
    )
    ON CONFLICT (external_system, external_id) DO UPDATE
      SET tarefa_dono_id = COALESCE(public.external_tasks.tarefa_dono_id, EXCLUDED.tarefa_dono_id)
    RETURNING * INTO v_task;
  END IF;

  v_origem_efetiva := COALESCE(v_origem_tarefa, v_task.origem_tarefa, 'propria');
  v_efeito := jsonb_build_object(
    'tipo', p_tipo, 'versao_dono', v_versao,
    'tarefa_dono_id', v_dono, 'external_task_id', v_task.id, 'user_id', v_user);

  IF p_tipo = 'tarefa.criada' THEN
__CORPO_CRIADA__

  ELSIF p_tipo = 'tarefa.atrasada' THEN
    v_dia := COALESCE((NULLIF(p_dados ->> 'dia', '')::timestamptz AT TIME ZONE 'America/Sao_Paulo')::date,
                      (COALESCE(p_ocorrido_em, now()) AT TIME ZONE 'America/Sao_Paulo')::date);
    v_xp := 0;
__CORPO_ATRASADA_PENALIDADE__
__RITO_ATRASADA__
__CORPO_ATRASADA_EFEITO__
  ELSIF p_tipo = 'tarefa.concluida' THEN
__CORPO_CONCLUIDA__
  ELSIF p_tipo IN ('tarefa.reaberta', 'tarefa.cancelada') THEN
__CORPO_REABERTA__
__RITO_REABERTA__
  END IF;

__FIM__
END;
$fn$;

COMMENT ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb) IS
  'Aplica um evento tarefa.* do kit promo-tarefas: inbox por evento_id, ordem por versao_dono, penalidade diaria de atraso, estorno por lancamento e o rito do atraso (abre no atrasada, devolve a perda proposta no reaberta).';

REVOKE ALL ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb)
  TO service_role;

COMMIT;