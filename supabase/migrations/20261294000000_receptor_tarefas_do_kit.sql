-- ============================================================================
-- Receptor de `tarefa.*` do kit promo-tarefas (DD-88)
-- ============================================================================
-- A TAREFA do coordenador no mural (2026-12-14 19:31) apontou: o Task Gifts e
-- destino dos eventos `tarefa.concluida` / `tarefa.atrasada` / `tarefa.reaberta`
-- e nao tinha receptor. O caminho certo ja existia e nao tinha chamador:
-- `external_tasks` + `complete_external_task`. Esta migration fecha a lacuna
-- sem recriar nada:
--
--   0) `economy_grants` ganha `revoked_at`: desfazer credito e lancamento, nunca
--      DELETE; `economy_credit` reativa a reserva revogada.
--   1) `external_tasks` ganha o vinculo do evento (`tarefa_dono_id`,
--      `versao_dono`, `origem_tarefa`, responsavel) sem alterar o que existia.
--   2) `economy_reward_source` ganha o tipo `external_task`: o valor vem da
--      propria linha, nunca do cliente.
--   3) `aplicar_evento_tarefa` e a transacao de UM evento do kit: inbox por
--      `evento_id`, ordem por `versao_dono`, pontuacao por hora util de atraso
--      medida pelo DONO, penalidade diaria de `tarefa.atrasada` e estorno em
--      `tarefa.reaberta` / `tarefa.cancelada`.
--   4) `tarefa_pontuacao_config` (+ tela) e onde o dono decide os valores.
--
-- A fila de saida do kit (`evento_destinos`, `outbox`, `outbox_entregas`,
-- `evento_publicacao_falha`) NAO e copiada aqui: este sistema nao publica
-- evento nenhum para a malha, e a copia ficaria sem publicador (veredito do
-- coordenador na #917, item 8).
--
-- O Task Gifts NAO cria tarefa: quem cria e o sistema dono (kit). Aqui a linha
-- nasce em `pending` em `tarefa.criada` e so pontua na conclusao.
--
-- Envelope recebido (o do kit, RB-004):
--   { "evento_id": uuid, "tipo": "tarefa.concluida", "versao": 2,
--     "origem": "promo-tarefas", "ocorrido_em": iso,
--     "ids":   { "tarefa_dono_id": uuid, "dp_colaborador_id": uuid },
--     "dados": { "sistema_dono", "versao_dono", "titulo", "tipo", "origem",
--                "concluida_em", "prazo", "atraso_horas_uteis", ... } }
-- ============================================================================
-- 0) Reserva de idempotencia revogavel
-- ---------------------------------------------------------------------------
-- `economy_grants` registra o valor realmente pago por evento. Faltava o
-- caminho de desfazer: sem ele a unica saida era DELETE, que joga fora o
-- historico do que foi creditado. `revoked_at` marca a reserva desfeita e
-- `economy_credit` volta a aceitar o mesmo evento.
ALTER TABLE public.economy_grants
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz;

COMMENT ON COLUMN public.economy_grants.revoked_at IS
  'Quando preenchida, a pontuacao deste evento foi desfeita (tarefa reaberta/cancelada) e o credito pode ser pago de novo.';

CREATE OR REPLACE FUNCTION public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer DEFAULT 0)
RETURNS TABLE(id uuid, xp integer, level integer, coins integer, amount integer, already boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_xp INTEGER;
  v_level INTEGER;
  v_coins INTEGER;
  v_amount INTEGER;
  v_base INTEGER;
  v_owner UUID;
  v_multiplicador NUMERIC := 1.0;
  v_multiplicador_power NUMERIC := 1.0;
  v_bonus_combo INTEGER := 0;
  v_bonus_cliente INTEGER := GREATEST(COALESCE(p_bonus, 0), 0);
BEGIN
  IF p_credit NOT IN ('xp', 'coins') THEN
    RAISE EXCEPTION 'credito invalido: %', p_credit;
  END IF;

  -- Trava de idempotencia: a linha so existe uma vez por evento/credito.
  -- Reserva de idempotencia. Quem reabre/finaliza um evento marca a reserva
  -- como revogada em vez de apagar a linha: o historico do que ja foi pago
  -- continua auditavel. Reserva viva continua bloqueando o credito repetido;
  -- reserva revogada volta a valer (o evento novo pagou de novo).
  INSERT INTO public.economy_grants (user_id, kind, source_id, credit, amount, revoked_at)
  VALUES (p_user_id, p_kind, p_source_id, p_credit, 0, NULL)
  ON CONFLICT (user_id, kind, source_id, credit)
  DO UPDATE SET revoked_at = NULL, amount = 0
    WHERE public.economy_grants.revoked_at IS NOT NULL;

  IF NOT FOUND THEN
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  SELECT s.owner_id,
         CASE WHEN p_credit = 'xp' THEN s.xp_amount ELSE s.coin_amount END
    INTO v_owner, v_base
    FROM public.economy_reward_source(p_kind, p_source_id) s;

  IF v_owner IS NULL OR v_owner <> p_user_id THEN
    -- Sem fato previo para este usuario: nao credita. A reserva NAO e
    -- apagada: fica revogada, com a trilha da tentativa, e volta a valer
    -- quando o fato existir.
    UPDATE public.economy_grants g
       SET revoked_at = now(), revoke_reason = 'sem_fato_previo'
     WHERE g.user_id = p_user_id AND g.kind = p_kind
       AND g.source_id = p_source_id AND g.credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  IF COALESCE(v_base, 0) <= 0 THEN
    UPDATE public.economy_grants g SET amount = 0
     WHERE g.user_id = p_user_id AND g.kind = p_kind
       AND g.source_id = p_source_id AND g.credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  v_amount := v_base;

  IF p_credit = 'xp' THEN
    -- Combo vigente do destinatario, decidido aqui (o cliente nao escolhe).
    UPDATE public.user_combos uc
       SET actions_count = uc.actions_count + 1,
           last_action_at = now()
     WHERE uc.user_id = p_user_id
       AND uc.combo_date = CURRENT_DATE
    RETURNING LEAST(GREATEST(uc.max_multiplier_reached, 1.0), 2.0) INTO v_multiplicador;

    -- Power-up vigente do destinatario, tambem decidido aqui. Combo e
    -- power-up NAO empilham: dividem o mesmo teto de 2x (regra da main).
    SELECT LEAST(GREATEST(up.multiplier, 1.0), 2.0) INTO v_multiplicador_power
      FROM public.user_power_ups up
     WHERE up.user_id = p_user_id
       AND up.expires_at > now()
     ORDER BY up.expires_at DESC
     LIMIT 1;

    v_multiplicador := GREATEST(COALESCE(v_multiplicador, 1.0),
                                COALESCE(v_multiplicador_power, 1.0));
    v_bonus_combo := ROUND(v_base * (v_multiplicador - 1));

    -- Bonus de combo limitado a 2x o valor autorizado; o bonus vindo do
    -- cliente (p_bonus) mantem o mesmo teto.
    v_amount := v_base
              + LEAST(v_bonus_combo, v_base)
              + LEAST(v_bonus_cliente, v_base);

    IF LEAST(v_bonus_combo, v_base) + LEAST(v_bonus_cliente, v_base) > 0 THEN
      UPDATE public.user_combos uc
         SET total_bonus_xp = uc.total_bonus_xp
                              + LEAST(v_bonus_combo, v_base)
                              + LEAST(v_bonus_cliente, v_base)
       WHERE uc.user_id = p_user_id
         AND uc.combo_date = CURRENT_DATE;
    END IF;

    UPDATE public.profiles AS pr
       SET xp = pr.xp + v_amount,
           level = GREATEST(pr.level, floor((pr.xp + v_amount) / 1000) + 1)
     WHERE pr.id = p_user_id
     RETURNING pr.id, pr.xp, pr.level, pr.coins INTO id, v_xp, v_level, v_coins;
  ELSE
    UPDATE public.profiles AS pr
       SET coins = pr.coins + v_amount
     WHERE pr.id = p_user_id
     RETURNING pr.id, pr.xp, pr.level, pr.coins INTO id, v_xp, v_level, v_coins;
  END IF;

  IF id IS NULL THEN
    RAISE EXCEPTION 'perfil nao encontrado';
  END IF;

  UPDATE public.economy_grants g SET amount = v_amount
   WHERE g.user_id = p_user_id AND g.kind = p_kind
     AND g.source_id = p_source_id AND g.credit = p_credit;

  RETURN QUERY SELECT id, v_xp, v_level, v_coins, v_amount, FALSE;
END;
$$;

-- So o servidor credita. Nenhum consumidor em `src/` chama `economy_credit`
-- (grep vazio) e deixar EXECUTE para `authenticated` permitiria o cliente
-- escolher `source_id`/`credit` e virar fabrica de XP. Quem paga e
-- `aplicar_evento_tarefa`.
REVOKE ALL ON FUNCTION public.economy_credit(uuid, text, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.economy_credit(uuid, text, text, text, integer) TO service_role;

COMMENT ON FUNCTION public.economy_credit(uuid, text, text, text, integer) IS
  'Credita uma vez por evento (economy_grants). O XP leva o bonus do combo vigente do dia, decidido no servidor e limitado a 2x o valor autorizado. Reserva revogada (revoked_at) volta a valer.';

-- ---------------------------------------------------------------------------
-- 1) Colunas de vinculo do evento
-- ---------------------------------------------------------------------------
-- `tarefa_dono_id` e o `ids.tarefa_dono_id` do envelope: o id da tarefa no
-- sistema dono. E por ele (e nao pelo titulo) que a pontuacao e guardada, porque
-- um evento FINAL substitui o final anterior da MESMA tarefa.
ALTER TABLE public.external_tasks
  ADD COLUMN IF NOT EXISTS tarefa_dono_id uuid,
  ADD COLUMN IF NOT EXISTS versao_dono integer,
  ADD COLUMN IF NOT EXISTS origem_tarefa text,
  ADD COLUMN IF NOT EXISTS assignee_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reopened_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_event text,
  ADD COLUMN IF NOT EXISTS last_evento_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS external_tasks_dono_idx
  ON public.external_tasks (tarefa_dono_id) WHERE tarefa_dono_id IS NOT NULL;

COMMENT ON COLUMN public.external_tasks.tarefa_dono_id IS
  'ids.tarefa_dono_id do envelope do kit: a tarefa no sistema dono (DD-88).';
COMMENT ON COLUMN public.external_tasks.versao_dono IS
  'tarefas.versao do dono no momento do evento. A entrega nao garante ordem: vale o maior.';
COMMENT ON COLUMN public.external_tasks.origem_tarefa IS
  'regra | propria | atribuida. So `propria` nao pontua (nem ganha nem perde).';
COMMENT ON COLUMN public.external_tasks.assignee_user_id IS
  'Quem executa a tarefa no sistema dono; e o dono da pontuacao.';
COMMENT ON COLUMN public.external_tasks.reopened_at IS
  'Ultima vez que o dono reabriu a tarefa; marca que a pontuacao foi desfeita.';
COMMENT ON COLUMN public.external_tasks.last_event IS
  'Ultimo evento do kit aplicado nesta linha (tarefa.criada, tarefa.concluida...).';
COMMENT ON COLUMN public.external_tasks.last_evento_id IS
  'evento_id do ultimo evento aplicado: a reentrega do mesmo evento nao refaz nada.';

-- Teto do valor pago por tarefa externa: a linha e escrita pelo receptor, mas
-- escrita direta na tabela (admin/SQL) nao pode fabricar economia. `NOT VALID`
-- barra toda escrita nova sem quebrar linhas legadas.
DO $teto$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.external_tasks'::regclass
       AND conname = 'external_tasks_reward_teto'
  ) THEN
    ALTER TABLE public.external_tasks
      ADD CONSTRAINT external_tasks_reward_teto CHECK (
        COALESCE(xp_reward, 0) BETWEEN 0 AND 10000
        AND COALESCE(coin_reward, 0) BETWEEN 0 AND 10000
      ) NOT VALID;
  END IF;
END
$teto$;

-- ---------------------------------------------------------------------------
-- 1.1) Parametros da regra de pontuacao â€” em tela, decididos pelo dono
-- ---------------------------------------------------------------------------
ALTER TABLE public.economy_grants
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz,
  ADD COLUMN IF NOT EXISTS revoke_reason text;

CREATE TABLE IF NOT EXISTS public.tarefa_pontuacao_config (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  xp_padrao integer NOT NULL DEFAULT 50 CHECK (xp_padrao BETWEEN 0 AND 10000),
  coins_padrao integer NOT NULL DEFAULT 25 CHECK (coins_padrao BETWEEN 0 AND 10000),
  xp_por_hora_util_atraso integer NOT NULL DEFAULT 10 CHECK (xp_por_hora_util_atraso BETWEEN 0 AND 10000),
  bonus_antecipacao_percent integer NOT NULL DEFAULT 10 CHECK (bonus_antecipacao_percent BETWEEN 0 AND 100),
  percentual_xp_em_atraso integer NOT NULL DEFAULT 100 CHECK (percentual_xp_em_atraso BETWEEN 0 AND 100),
  percentual_moedas_em_atraso integer NOT NULL DEFAULT 50 CHECK (percentual_moedas_em_atraso BETWEEN 0 AND 100),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid
);

-- Quem ja aplicou a versao anterior ganha as duas colunas novas.
ALTER TABLE public.tarefa_pontuacao_config
  ADD COLUMN IF NOT EXISTS percentual_xp_em_atraso integer NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS percentual_moedas_em_atraso integer NOT NULL DEFAULT 50;

INSERT INTO public.tarefa_pontuacao_config (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.tarefa_pontuacao_config ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.tarefa_pontuacao_config FROM PUBLIC, anon;
GRANT SELECT ON public.tarefa_pontuacao_config TO authenticated;

DROP POLICY IF EXISTS "tarefa_pontuacao_config_leitura" ON public.tarefa_pontuacao_config;
CREATE POLICY "tarefa_pontuacao_config_leitura"
  ON public.tarefa_pontuacao_config FOR SELECT TO authenticated
  USING (true);

COMMENT ON COLUMN public.tarefa_pontuacao_config.xp_por_hora_util_atraso IS
  'XP perdido por HORA UTIL de atraso, medido pelo sistema dono (`atraso_horas_uteis` do evento).';
COMMENT ON COLUMN public.tarefa_pontuacao_config.bonus_antecipacao_percent IS
  'Bonus de XP (por cento do xp_reward) quando a entrega vem antes do prazo.';
COMMENT ON COLUMN public.tarefa_pontuacao_config.percentual_xp_em_atraso IS
  'Quanto do xp_padrao a conclusao atrasada ainda paga (por cento). Antes era 100 cravado no codigo.';
COMMENT ON COLUMN public.tarefa_pontuacao_config.percentual_moedas_em_atraso IS
  'Quanto do coins_padrao a conclusao atrasada ainda paga (por cento). Antes era 50 (metade) cravado no codigo.';

-- A tela grava por aqui: um registro so (id = true), so admin/manager.
-- A versao de 4 parametros sai: quem grava agora tambem decide os percentuais
-- de atraso (antes cravados em 100% do XP e 50% das moedas).
DROP FUNCTION IF EXISTS public.tarefa_pontuacao_salvar(integer, integer, integer, integer);

CREATE OR REPLACE FUNCTION public.tarefa_pontuacao_salvar(
  p_xp_padrao integer,
  p_coins_padrao integer,
  p_xp_por_hora_util_atraso integer,
  p_bonus_antecipacao_percent integer,
  p_percentual_xp_em_atraso integer,
  p_percentual_moedas_em_atraso integer
)
RETURNS public.tarefa_pontuacao_config
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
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
$fn$;

REVOKE ALL ON FUNCTION public.tarefa_pontuacao_salvar(integer, integer, integer, integer, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tarefa_pontuacao_salvar(integer, integer, integer, integer, integer, integer) TO authenticated;

-- ---------------------------------------------------------------------------
-- 1.2) Inbox dos eventos: trava de duplicata por evento_id (kit, RB-004)
-- ---------------------------------------------------------------------------
-- Igual ao `evento_inbox` do kit, com o que so este sistema precisa: o efeito
-- economico ja aplicado (para estornar exatamente o que foi pago) e o maior
-- `versao_dono` ja aplicado por tarefa (a entrega nao garante ordem).
CREATE TABLE IF NOT EXISTS public.evento_inbox (
  evento_id     uuid PRIMARY KEY,
  tipo          text NOT NULL,
  origem        text,
  ocorrido_em   timestamptz,
  ids           jsonb NOT NULL DEFAULT '{}'::jsonb,
  dados         jsonb NOT NULL DEFAULT '{}'::jsonb,
  recebido_em   timestamptz NOT NULL DEFAULT now(),
  processado_em timestamptz,
  efeito        jsonb
);

CREATE INDEX IF NOT EXISTS evento_inbox_tipo_idx
  ON public.evento_inbox (tipo, recebido_em);

ALTER TABLE public.evento_inbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evento_inbox FROM anon, authenticated;
GRANT ALL ON public.evento_inbox TO service_role;

CREATE TABLE IF NOT EXISTS public.tarefa_evento_estado (
  tarefa_dono_id     uuid PRIMARY KEY,
  versao_aplicada    integer NOT NULL,
  ultimo_evento_id   uuid,
  ultimo_tipo        text,
  atualizado_em      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tarefa_evento_estado ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tarefa_evento_estado FROM anon, authenticated;
GRANT ALL ON public.tarefa_evento_estado TO service_role;

COMMENT ON TABLE public.tarefa_evento_estado IS
  'Maior versao_dono aplicada por tarefa do dono: evento de versao menor/igual nao repete efeito economico.';

-- ---------------------------------------------------------------------------
-- 1.3) Vinculo colaborador do DP <-> perfil daqui
-- ---------------------------------------------------------------------------
-- `ids.dp_colaborador_id` vem do Departamento Pessoal e o id de la NAO e o id
-- do perfil daqui (sao bancos diferentes). Sem esta tabela o evento chega com
-- responsavel e nao existe de quem descontar/creditar. O vinculo e declarado
-- uma vez (tela de administracao) e vale para todos os eventos seguintes.
CREATE TABLE IF NOT EXISTS public.colaborador_vinculo (
  dp_colaborador_id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  email text,
  vinculado_por uuid,
  vinculado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS colaborador_vinculo_user_idx
  ON public.colaborador_vinculo (user_id);

ALTER TABLE public.colaborador_vinculo ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "colaborador_vinculo_gestor" ON public.colaborador_vinculo;
CREATE POLICY "colaborador_vinculo_gestor"
  ON public.colaborador_vinculo FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

REVOKE ALL ON public.colaborador_vinculo FROM PUBLIC, anon;
GRANT SELECT ON public.colaborador_vinculo TO authenticated;
GRANT ALL ON public.colaborador_vinculo TO service_role;

COMMENT ON TABLE public.colaborador_vinculo IS
  'De-para entre o colaborador do Departamento Pessoal (ids.dp_colaborador_id) e o perfil daqui. Sem ele o evento de tarefa chega sem dono da pontuacao.';

-- A tela chama esta funcao: amarra o colaborador do DP ao perfil pelo e-mail.
CREATE OR REPLACE FUNCTION public.colaborador_vinculo_salvar(
  p_dp_colaborador_id uuid,
  p_email text
)
RETURNS public.colaborador_vinculo
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_user uuid;
  v_linha public.colaborador_vinculo;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')
  ) THEN
    RAISE EXCEPTION 'somente admin ou manager vincula colaborador'
      USING ERRCODE = '42501';
  END IF;

  SELECT pr.id INTO v_user
    FROM public.profiles pr
   WHERE lower(pr.email) = lower(trim(p_email))
   LIMIT 1;

  IF v_user IS NULL THEN
    RAISE EXCEPTION 'nenhum perfil com o e-mail %', trim(p_email)
      USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.colaborador_vinculo AS cv (dp_colaborador_id, user_id, email, vinculado_por)
  VALUES (p_dp_colaborador_id, v_user, lower(trim(p_email)), auth.uid())
  ON CONFLICT (dp_colaborador_id) DO UPDATE
    SET user_id = EXCLUDED.user_id,
        email = EXCLUDED.email,
        vinculado_por = EXCLUDED.vinculado_por,
        vinculado_em = now()
  RETURNING * INTO v_linha;

  RETURN v_linha;
END;
$fn$;

REVOKE ALL ON FUNCTION public.colaborador_vinculo_salvar(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.colaborador_vinculo_salvar(uuid, text) TO authenticated;-- ---------------------------------------------------------------------------
-- 2) economy_reward_source com o tipo external_task
--    (a linha da tarefa manda no valor: `xp_reward`/`coin_reward` gravados
--     pelo receptor antes de creditar; o cliente nunca decide quanto entra)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.economy_reward_source(p_kind text, p_source_id text)
 RETURNS TABLE(event_kind text, owner_id uuid, xp_amount integer, coin_amount integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_kind = 'external_task' then
    -- `p_source_id` e o id da linha em external_tasks. O dono do credito e o
    -- assignee_user_id (ou o user_id legado) e o valor pago fica na PROPRIA
    -- linha (xp_reward/coin_reward), gravado pelo receptor antes de creditar.
    -- So conta como fato consumado com `completed_at` preenchido.
    return query
      select 'external_task'::text,
             coalesce(et.assignee_user_id, et.user_id),
             greatest(coalesce(et.xp_reward, 0), 0),
             greatest(coalesce(et.coin_reward, 0), 0)
        from public.external_tasks et
       where et.id::text = p_source_id
         and et.completed_at is not null
         and et.status in ('done', 'on_time', 'late')
         -- Origem `propria` nao pontua (regra do dono) e a linha tem de vir do
         -- receptor, com o vinculo do evento: sem isso o valor foi digitado
         -- por fora e nao e fato do kit.
         and coalesce(et.origem_tarefa, 'propria') <> 'propria'
         and et.tarefa_dono_id is not null
         -- Teto do valor: escrita direta na tabela nao fabrica economia.
         and coalesce(et.xp_reward, 0) between 0 and 10000
         and coalesce(et.coin_reward, 0) between 0 and 10000;
  elsif p_kind = 'achiev' then
    return query
      select 'achiev'::text, ua.user_id, a.xp_reward, a.coin_reward
        from public.user_achievements ua
        join public.achievements a on a.id = ua.achievement_id
       where a.key = p_source_id;
  elsif p_kind = 'seasonal' then
    return query
      select 'seasonal'::text, usp.user_id, sc.xp_reward, sc.coin_reward
        from public.user_seasonal_progress usp
        join public.seasonal_challenges sc on sc.id = usp.challenge_id
       where sc.id::text = p_source_id
         and usp.claimed
         and usp.completed_at is not null;
  elsif p_kind = 'quest' then
    return query
      select 'quest'::text, qa.user_id, q.xp_reward, q.coin_reward
        from public.quest_assignments qa
        join public.custom_quests q on q.id = qa.quest_id
       where qa.id::text = p_source_id
         and qa.completed_at is not null;
  elsif p_kind = 'mission' then
    return query
      select 'mission'::text, ump.user_id, m.xp_reward, m.coin_reward
        from public.user_mission_progress ump
        join public.department_missions m on m.id = ump.mission_id
       where ump.id::text = p_source_id
         and ump.claimed
         and ump.completed_at is not null;
  elsif p_kind = 'campaign' then
    return query
      select 'campaign'::text, cp.user_id,
             greatest(cp.xp_earned, c.xp_reward),
             greatest(cp.coins_earned, c.coin_reward)
        from public.campaign_participants cp
        join public.sales_campaigns c on c.id = cp.campaign_id
       where cp.id::text = p_source_id
         and cp.completed_at is not null;
  elsif p_kind = 'weekly' then
    return query
      select 'weekly'::text, wc.winner_id, wc.xp_reward, wc.coin_reward
        from public.weekly_challenges wc
       where wc.id::text = p_source_id
         and wc.winner_id is not null;
  elsif p_kind = 'challenge' then
    return query
      select 'challenge'::text, uc.user_id, uc.xp_reward, uc.coin_reward
        from public.user_challenges uc
       where uc.id::text = p_source_id
         and uc.user_id = auth.uid()
         and uc.completed_at is not null;
  elsif p_kind = 'duel' then
    return query
      select 'duel'::text, d.winner_id, d.xp_reward, d.coin_reward
        from public.direct_duels d
       where d.id::text = p_source_id
         and d.status = 'completed'
         and d.winner_id is not null;
  elsif p_kind = 'celebration' then
    -- Resgate da celebracao do dia. O valor e recalculado aqui, nunca lido de
    -- celebrations.xp_reward: essa coluna e digitada pelo CelebrationManager e
    -- o proprio dono do perfil pode inserir a celebracao pelo client. O tempo de
    -- casa tem teto de 20 anos porque birth_date/hire_date sao editaveis pelo
    -- usuario em updateProfileDates.
    RETURN QUERY
      SELECT 'celebration'::text,
             c.user_id,
             CASE c.celebration_type
               WHEN 'birthday' THEN 50
               WHEN 'work_anniversary' THEN 100 * LEAST(GREATEST(COALESCE(c.year_count, 0), 0), 20)
               ELSE 0
             END,
             CASE c.celebration_type
               WHEN 'birthday' THEN 25
               WHEN 'work_anniversary' THEN 50 * LEAST(GREATEST(COALESCE(c.year_count, 0), 0), 20)
               ELSE 0
             END
        FROM public.celebrations c
       WHERE c.id::text = p_source_id
         AND c.reward_granted_at IS NOT NULL
         AND c.celebration_date = CURRENT_DATE
         AND c.user_id = auth.uid();
  elsif p_kind = 'checkin' then
    return query
      select 'checkin'::text, ar.user_id, coalesce(s.xp_punctual_checkin, 15), 0
        from public.attendance_records ar
        left join public.attendance_settings s on s.department_id = (
          select tm.department_id from public.team_members tm where tm.user_id = ar.user_id
        )
       where ar.id::text = p_source_id
         and ar.is_punctual;
  elsif p_kind = 'kudos' then
    return query
      select 'kudos'::text, k.to_user_id, coalesce(b.xp_value, 25), 0
        from public.kudos k
        left join public.kudos_badges b on b.id = k.badge_id
       where k.id::text = p_source_id
         and k.from_user_id = auth.uid();
  elsif p_kind = 'onboard' then
    return query
      select 'onboard'::text, op.user_id, r.xp_reward, r.coin_reward
        from public.onboarding_progress op
        cross join public.onboarding_step_rewards() r
       where op.user_id = auth.uid()
         and r.step_id = p_source_id
         and p_source_id = any (op.rewards_claimed);
  elsif p_kind = 'mentoring' then
    return query
      select 'mentoring'::text,
             mp.mentor_id,
             mm.xp_reward,
             mm.coin_reward
        from public.mentorship_mission_progress p
        join public.mentorship_pairs mp on mp.id = p.pair_id
        join public.mentorship_missions mm on mm.id = p.mission_id
       where p.id::text = p_source_id
         and p.completed_by_mentor
         and p.completed_by_apprentice
         and auth.uid() in (mp.mentor_id, mp.apprentice_id);
  elsif p_kind = 'trail' then
    return query
      select 'trail'::text, mp.user_id, m.xp_reward, 0
        from public.module_progress mp
        join public.trail_modules m on m.id = mp.module_id
       where mp.module_id::text = p_source_id
         and mp.user_id = auth.uid()
         and mp.completed_at is not null;
  elsif p_kind = 'trail_finish' then
    -- Fato: a matricula ficou concluida (o percentual e calculado no servidor).
    return query
      select 'trail_finish'::text, te.user_id, lt.xp_reward, lt.coin_reward
        from public.trail_enrollments te
        join public.learning_trails lt on lt.id = te.trail_id
       where te.id::text = p_source_id
         and te.user_id = auth.uid()
         and te.completed_at is not null;
  ELSIF p_kind = 'mentoring_part' THEN
    -- Fato: o proprio lado (mentor ou mentorado) concluiu a sua parte da missao.
    -- `p_source_id` carrega o papel: '<progress_id>:mentor' ou '<progress_id>:apprentice'.
    RETURN QUERY
      SELECT 'mentoring_part'::text,
             CASE WHEN split_part(p_source_id, ':', 2) = 'mentor' THEN mp.mentor_id ELSE mp.apprentice_id END,
             mm.xp_reward,
             mm.coin_reward
        FROM public.mentorship_mission_progress p
        JOIN public.mentorship_pairs mp ON mp.id = p.pair_id
        JOIN public.mentorship_missions mm ON mm.id = p.mission_id
       WHERE p.id::text = split_part(p_source_id, ':', 1)
         AND CASE WHEN split_part(p_source_id, ':', 2) = 'mentor'
                  THEN p.completed_by_mentor AND auth.uid() = mp.mentor_id
                  ELSE p.completed_by_apprentice AND auth.uid() = mp.apprentice_id
             END;
  else
    raise exception 'evento de economia desconhecido: %', p_kind
      using hint = 'use external_task, achiev, seasonal, quest, mission, celebration, checkin, kudos, duel, onboard, trail, trail_finish, mentoring ou mentoring_part';
  end if;
end $function$;

-- ---------------------------------------------------------------------------
-- 3) aplicar_evento_tarefa Ã¢â‚¬â€ a transacao inteira de UM evento do kit
-- ---------------------------------------------------------------------------
-- Esta e a unica porta de escrita dos eventos `tarefa.*`. Ela junta, na mesma
-- transacao, as quatro coisas que o veredito cobrou:
--
--   * idempotencia por `evento_id` (inbox: reentrega responde e nao repete);
--   * ordem por `versao_dono` (a entrega nao garante ordem; vale a maior);
--   * atraso lido do EVENTO (`dados.atraso_horas_uteis`), nunca recalculado;
--   * desfazer por lancamento (`economy_grants.revoked_at`), nunca DELETE.
--
-- Regras de negocio (contrato do kit + decisao do dono):
--   tarefa.criada    abre a linha em `pending`, nao pontua.
--   tarefa.atrasada  penalidade DIARIA: perde horas x valor da hora, uma vez
--                    por dia util por tarefa (trava em tarefa_penalidade_aplicada).
--   tarefa.concluida paga. Sem atraso = moedas cheias + bonus de antecipacao;
--                    com atraso = metade das moedas e nenhum bonus.
--   tarefa.reaberta  / tarefa.cancelada estornam o que foi pago e liberam o
--                    evento para ser pago de novo se voltar.
--   origem = 'propria' nao ganha nem perde ponto (ausente = propria).
--
-- `tarefa.concluida` de tarefa desconhecida ABRE a linha em vez de falhar: o
-- contrato do kit nao entrega `tarefa.criada` a este sistema, entao a primeira
-- noticia de uma tarefa pode ser a conclusao. Nada e silencioso: a linha nasce
-- com o que o evento trouxe e o efeito volta no JSON.
CREATE TABLE IF NOT EXISTS public.tarefa_penalidade_aplicada (
  tarefa_dono_id uuid NOT NULL,
  dia date NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  xp_deducted integer NOT NULL CHECK (xp_deducted > 0),
  atraso_horas_uteis numeric,
  evento_id uuid,
  aplicada_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tarefa_dono_id, dia)
);

COMMENT ON TABLE public.tarefa_penalidade_aplicada IS
  'Uma linha por tarefa e dia util: garante que a penalidade de atraso nao seja cobrada duas vezes no mesmo dia (reentrega ou evento repetido).';

ALTER TABLE public.tarefa_penalidade_aplicada ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tarefa_penalidade_aplicada FROM anon, authenticated;
GRANT ALL ON public.tarefa_penalidade_aplicada TO service_role;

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
    SELECT e.versao_aplicada INTO v_versao_aplicada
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
    UPDATE public.external_tasks et
       SET title = COALESCE(NULLIF(v_titulo, ''), et.title),
           deadline_at = COALESCE(v_prazo, et.deadline_at),
           assignee_user_id = COALESCE(et.assignee_user_id, v_user),
           user_id = COALESCE(et.user_id, v_user),
           tarefa_dono_id = v_dono,
           versao_dono = v_versao,
           origem_tarefa = COALESCE(v_origem_tarefa, et.origem_tarefa),
           last_event = p_tipo,
           last_evento_id = p_evento_id,
           updated_at = now()
     WHERE et.id = v_task.id;
    v_efeito := v_efeito || jsonb_build_object('pontuou', false);

  ELSIF p_tipo = 'tarefa.atrasada' THEN
    v_dia := COALESCE((NULLIF(p_dados ->> 'dia', '')::timestamptz AT TIME ZONE 'America/Sao_Paulo')::date,
                      (COALESCE(p_ocorrido_em, now()) AT TIME ZONE 'America/Sao_Paulo')::date);
    v_xp := 0;

    IF v_origem_efetiva <> 'propria' AND v_user IS NOT NULL THEN
      v_xp := LEAST(v_cfg.xp_padrao,
                    GREATEST(ROUND(COALESCE(v_horas, 0) * v_cfg.xp_por_hora_util_atraso)::integer, 1));
    END IF;

    UPDATE public.external_tasks et
       SET metadata = et.metadata || jsonb_build_object(
             'ultimo_atraso', jsonb_build_object(
               'dia', v_dia, 'atraso_horas_uteis', v_horas,
               'dias_uteis_atraso', v_dias, 'evento_id', p_evento_id)),
           deadline_at = COALESCE(v_prazo, et.deadline_at),
           tarefa_dono_id = v_dono,
           versao_dono = v_versao,
           last_event = p_tipo,
           last_evento_id = p_evento_id,
           updated_at = now()
     WHERE et.id = v_task.id;

    IF v_xp > 0 THEN
      INSERT INTO public.tarefa_penalidade_aplicada AS pa
        (tarefa_dono_id, dia, user_id, xp_deducted, atraso_horas_uteis, evento_id)
      VALUES (v_dono, v_dia, v_user, v_xp, v_horas, p_evento_id)
      ON CONFLICT (tarefa_dono_id, dia) DO NOTHING;
      GET DIAGNOSTICS v_ja = ROW_COUNT;

      IF v_ja > 0 THEN
        UPDATE public.profiles pr
           SET xp = GREATEST(0, pr.xp - v_xp), updated_at = now()
         WHERE pr.id = v_user;
        INSERT INTO public.task_penalties (user_id, task_score_id, penalty_type, xp_deducted, reason)
        VALUES (v_user, NULL, 'late', v_xp,
                'Tarefa externa (' || v_sistema || '): ' || v_titulo
                || ' - ' || COALESCE(v_horas, 0) || ' hora(s) util(eis) de atraso em ' || v_dia::text);
      END IF;
    END IF;

    -- Sem responsavel nao ha de quem descontar. O evento continua registrado
    -- (metadata + inbox) mas o efeito diz a verdade: nao aplicou. A edge
    -- devolve 409 para o alerta aparecer em vez do falso `aplicado: true`.
    v_efeito := v_efeito || jsonb_build_object(
      'xp_penalty', v_xp, 'late_hours', COALESCE(v_horas, 0),
      'is_late', true, 'dia', v_dia, 'already', v_xp > 0 AND v_ja = 0,
      'sem_responsavel', (v_origem_efetiva <> 'propria' AND v_user IS NULL));

  ELSIF p_tipo = 'tarefa.concluida' THEN
    IF v_origem_efetiva = 'propria' THEN
      UPDATE public.external_tasks et
         SET status = 'done',
             completed_at = COALESCE((NULLIF(p_dados ->> 'concluida_em', '')::timestamptz), now()),
             tarefa_dono_id = v_dono, versao_dono = v_versao,
             last_event = p_tipo, last_evento_id = p_evento_id, updated_at = now()
       WHERE et.id = v_task.id;
      v_efeito := v_efeito || jsonb_build_object('pontuou', false, 'motivo', 'origem_propria');

    ELSIF v_user IS NULL THEN
      -- Sem responsavel nao ha de quem creditar. NAO derruba a transacao: o
      -- rollback apagaria a trilha (inbox e estado) e a reentrega repetiria o
      -- mesmo erro para sempre. A linha fica marcada, o inbox guarda o motivo
      -- e a edge devolve 409 para o alerta abrir.
      UPDATE public.external_tasks et
         SET status = 'pending',
             tarefa_dono_id = v_dono,
             versao_dono = v_versao,
             origem_tarefa = COALESCE(v_origem_tarefa, et.origem_tarefa),
             deadline_at = COALESCE(v_prazo, et.deadline_at),
             metadata = et.metadata || jsonb_build_object(
               'ultima_conclusao', jsonb_build_object(
                 'sem_responsavel', true, 'evento_id', p_evento_id,
                 'versao_dono', v_versao)),
             last_event = p_tipo,
             last_evento_id = p_evento_id,
             updated_at = now()
       WHERE et.id = v_task.id;

      v_efeito := v_efeito || jsonb_build_object(
        'pontuou', false, 'sem_responsavel', true,
        'aviso', 'conclusao sem responsavel: vincule o colaborador do DP (colaborador_vinculo)');

    ELSE
      IF v_horas IS NULL OR v_horas = 0 THEN
        v_bonus := LEAST(ROUND(v_cfg.xp_padrao * v_cfg.bonus_antecipacao_percent / 100.0)::integer,
                         v_cfg.xp_padrao);
        v_xp := v_cfg.xp_padrao + v_bonus;
        v_coins := v_cfg.coins_padrao;
      ELSE
        -- Atraso: quanto ainda paga e decidido em tela
        -- (`percentual_xp_em_atraso` / `percentual_moedas_em_atraso`), nao
        -- cravado no codigo. Sem bonus de antecipacao.
        v_bonus := 0;
        v_xp := ROUND(v_cfg.xp_padrao
                      * COALESCE(v_cfg.percentual_xp_em_atraso, 100) / 100.0)::integer;
        v_coins := ROUND(v_cfg.coins_padrao
                         * COALESCE(v_cfg.percentual_moedas_em_atraso, 50) / 100.0)::integer;
      END IF;

      -- O valor pago fica na linha: `economy_reward_source('external_task')`
      -- le daqui, entao o cliente nunca decide quanto entra.
      UPDATE public.external_tasks et
         SET status = 'done',
             completed_at = COALESCE(NULLIF(p_dados ->> 'concluida_em', '')::timestamptz, now()),
             xp_reward = v_xp,
             coin_reward = v_coins,
             user_id = v_user,
             assignee_user_id = COALESCE(et.assignee_user_id, v_user),
             tarefa_dono_id = v_dono,
             versao_dono = v_versao,
             origem_tarefa = COALESCE(v_origem_tarefa, et.origem_tarefa),
             deadline_at = COALESCE(v_prazo, et.deadline_at),
             metadata = et.metadata || jsonb_build_object(
               'ultima_conclusao', jsonb_build_object(
                 'atraso_horas_uteis', COALESCE(v_horas, 0),
                 'versao_dono', v_versao, 'evento_id', p_evento_id)),
             last_event = p_tipo,
             last_evento_id = p_evento_id,
             updated_at = now()
       WHERE et.id = v_task.id;

      SELECT to_jsonb(c) INTO v_grant
        FROM public.economy_credit(v_user, 'external_task', v_task.id::text, 'xp', 0) c;
      IF v_coins > 0 THEN
        PERFORM public.economy_credit(v_user, 'external_task', v_task.id::text, 'coins', 0);
      END IF;

      IF NOT COALESCE((v_grant ->> 'already')::boolean, false) THEN
        UPDATE public.profiles pr
           SET quests_completed = pr.quests_completed + 1, updated_at = now()
         WHERE pr.id = v_user;
      END IF;

      v_efeito := v_efeito || jsonb_build_object(
        'pontuou', true,
        'xp_earned', COALESCE((v_grant ->> 'amount')::integer, 0),
        'early_bonus', v_bonus,
        'coins_earned', v_coins,
        'late_hours', COALESCE(v_horas, 0),
        'is_late', COALESCE(v_horas, 0) > 0,
        'already', COALESCE((v_grant ->> 'already')::boolean, false));
    END IF;

  ELSIF p_tipo IN ('tarefa.reaberta', 'tarefa.cancelada') THEN
    -- Desfazer por lancamento: a reserva continua no historico, revogada.
    IF v_user IS NOT NULL THEN
      DECLARE
        v_xp_pago integer;
        v_coins_pago integer;
      BEGIN
        SELECT COALESCE(SUM(CASE WHEN g.credit = 'xp' THEN g.amount ELSE 0 END), 0),
               COALESCE(SUM(CASE WHEN g.credit = 'coins' THEN g.amount ELSE 0 END), 0)
          INTO v_xp_pago, v_coins_pago
          FROM public.economy_grants g
         WHERE g.user_id = v_user
           AND g.kind = 'external_task'
           AND g.source_id = v_task.id::text
           AND g.revoked_at IS NULL;

        IF v_xp_pago > 0 OR v_coins_pago > 0 THEN
          UPDATE public.profiles pr
             SET xp = GREATEST(0, pr.xp - v_xp_pago),
                 coins = GREATEST(0, pr.coins - v_coins_pago),
                 updated_at = now()
           WHERE pr.id = v_user;
        END IF;

        UPDATE public.economy_grants g
           SET revoked_at = now(),
               revoke_reason = p_tipo || ' v' || v_versao,
               amount = 0
         WHERE g.user_id = v_user
           AND g.kind = 'external_task'
           AND g.source_id = v_task.id::text
           AND g.revoked_at IS NULL;

        v_efeito := v_efeito || jsonb_build_object(
          'desfez_pontuacao', (v_xp_pago + v_coins_pago) > 0,
          'xp_estornado', v_xp_pago, 'coins_estornados', v_coins_pago);
      END;
    ELSE
      v_efeito := v_efeito || jsonb_build_object('desfez_pontuacao', false);
    END IF;

    UPDATE public.external_tasks et
       SET status = CASE WHEN p_tipo = 'tarefa.cancelada' THEN 'cancelled' ELSE 'pending' END,
           completed_at = NULL,
           reopened_at = CASE WHEN p_tipo = 'tarefa.reaberta' THEN now() ELSE et.reopened_at END,
           tarefa_dono_id = v_dono,
           versao_dono = v_versao,
           last_event = p_tipo,
           last_evento_id = p_evento_id,
           updated_at = now()
     WHERE et.id = v_task.id;
  END IF;

  INSERT INTO public.tarefa_evento_estado AS e (
    tarefa_dono_id, versao_aplicada, ultimo_evento_id, ultimo_tipo, atualizado_em
  ) VALUES (v_dono, v_versao, p_evento_id, p_tipo, now())
  ON CONFLICT (tarefa_dono_id) DO UPDATE
    SET versao_aplicada = GREATEST(e.versao_aplicada, EXCLUDED.versao_aplicada),
        ultimo_evento_id = EXCLUDED.ultimo_evento_id,
        ultimo_tipo = EXCLUDED.ultimo_tipo,
        atualizado_em = now();

  UPDATE public.evento_inbox
     SET processado_em = now(), efeito = v_efeito
   WHERE evento_id = p_evento_id;

  IF COALESCE((v_efeito ->> 'sem_responsavel')::boolean, false) THEN
    RETURN jsonb_build_object('aplicado', false, 'motivo', 'sem_responsavel') || v_efeito;
  END IF;

  RETURN jsonb_build_object('aplicado', true, 'motivo', 'aplicado') || v_efeito;
END;
$fn$;

COMMENT ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb) IS
  'Aplica um evento tarefa.* do kit promo-tarefas: inbox por evento_id, ordem por versao_dono, penalidade diaria de atraso e estorno por lancamento. Unica porta de escrita dos eventos do kit.';

REVOKE ALL ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb)
  TO service_role;-- ---------------------------------------------------------------------------
-- 4) Leitura: o colaborador ve as proprias tarefas externas no sistema
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.minhas_tarefas_externas()
RETURNS TABLE (
  id uuid,
  external_system text,
  tarefa_dono_id uuid,
  title text,
  status text,
  deadline_at timestamptz,
  completed_at timestamptz,
  xp_reward integer,
  coin_reward integer,
  atraso_horas_uteis numeric,
  is_late boolean
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT et.et_id, et.external_system, et.tarefa_dono_id,
         COALESCE(et.title, 'Tarefa'), et.status, et.deadline_at, et.completed_at,
         et.xp_reward, et.coin_reward,
         NULLIF(et.metadata #>> '{ultima_conclusao,atraso_horas_uteis}', '')::numeric,
         COALESCE(NULLIF(et.metadata #>> '{ultima_conclusao,atraso_horas_uteis}', '')::numeric > 0, false)
    FROM (
      SELECT et2.id                AS et_id,
             et2.external_system,
             et2.tarefa_dono_id,
             et2.title,
             et2.status,
             et2.deadline_at,
             et2.completed_at,
             et2.xp_reward,
             et2.coin_reward,
             et2.metadata
        FROM public.external_tasks et2
       WHERE auth.uid() IS NOT NULL
         AND COALESCE(et2.assignee_user_id, et2.user_id) = auth.uid()
    ) et
   ORDER BY COALESCE(et.deadline_at, et.completed_at) DESC NULLS LAST
   LIMIT 100;
$fn$;

REVOKE ALL ON FUNCTION public.minhas_tarefas_externas() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.minhas_tarefas_externas() TO authenticated;-- ---------------------------------------------------------------------------
-- 5) Fila de saida do kit (RB-004) — o Task Gifts tambem publica
-- ---------------------------------------------------------------------------
-- Copia da secao 1-2 do modelo `sql/promo_eventos_modelo.sql` do kit
-- promo-tarefas 0.19.12 (o consumidor recebe o kit por `vendor-sync`; este
-- repositorio nao tem a arvore inteira porque nao usa a edge despachante —
-- quem entrega e a edge `eventos-despachante` do kit, instalada na PR de deploy).
create table if not exists public.evento_destinos (
  nome          text primary key,
  url           text not null check (url ~ '^https?://'),
  tipos         text[] not null default '{}',
  segredo_env   text not null check (segredo_env ~ '^PROMO_EVENTOS_[A-Z0-9_]+$'),
  nome_chave    text not null default 'ativa' check (nome_chave ~ '^[a-z][a-z0-9_]*$'),
  ativo         boolean not null default true,
  max_tentativas int not null default 7 check (max_tentativas between 1 and 20),
  criado_em     timestamptz not null default now()
);
alter table public.evento_destinos add column if not exists nome_chave text not null default 'ativa';
alter table public.evento_destinos alter column max_tentativas set default 7;

create table if not exists public.outbox (
  evento_id    uuid primary key default gen_random_uuid(),
  tipo         text not null check (tipo ~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$'),
  versao       int not null default 1,
  origem       text not null,
  ocorrido_em  timestamptz not null default now(),
  ids          jsonb not null default '{}'::jsonb check (jsonb_typeof(ids) = 'object'),
  dados        jsonb not null default '{}'::jsonb check (jsonb_typeof(dados) = 'object'),
  chave_unica  text not null
);
create index if not exists outbox_tipo_idx on public.outbox (tipo, ocorrido_em);
create unique index if not exists outbox_tipo_chave_idx on public.outbox (tipo, chave_unica);

create table if not exists public.outbox_entregas (
  evento_id            uuid not null references public.outbox(evento_id),
  destino              text not null references public.evento_destinos(nome),
  status               text not null default 'pendente'
                       check (status in ('pendente', 'enviando', 'erro', 'entregue', 'morto')),
  tentativas           int not null default 0,
  proxima_tentativa_em timestamptz not null default now(),
  reservado_em         timestamptz,
  ultimo_erro          text,
  entregue_em          timestamptz,
  primary key (evento_id, destino)
);
create index if not exists outbox_entregas_vez_idx on public.outbox_entregas (proxima_tentativa_em)
  where status in ('pendente', 'enviando', 'erro');

create table if not exists public.evento_publicacao_falha (
  id             bigserial primary key,
  evento_id      uuid,
  tipo           text not null,
  chave_negocio  text,
  origem         text,
  motivo         text not null,
  criado_em      timestamptz not null default now(),
  republicado_em timestamptz
);

alter table public.evento_destinos enable row level security;
alter table public.outbox enable row level security;
alter table public.outbox_entregas enable row level security;
alter table public.evento_publicacao_falha enable row level security;
revoke all on public.evento_destinos, public.outbox, public.outbox_entregas,
  public.evento_publicacao_falha from anon, authenticated;
grant all on public.evento_destinos, public.outbox, public.outbox_entregas,
  public.evento_publicacao_falha to service_role;
grant usage on sequence public.evento_publicacao_falha_id_seq to service_role;

-- ---------------------------------------------------------------------------
-- 6) Concessoes das funcoes deste arquivo
-- ---------------------------------------------------------------------------
DO $grants$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.proname = 'registrar_tarefa_externa') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.registrar_tarefa_externa(text, text, text, uuid, text, timestamptz, text, integer, integer, jsonb) FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.registrar_tarefa_externa(text, text, text, uuid, text, timestamptz, text, integer, integer, jsonb) TO service_role';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.proname = 'complete_external_task') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.complete_external_task(text, text, text, jsonb) FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.complete_external_task(text, text, text, jsonb) TO service_role';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.proname = 'reabrir_tarefa_externa') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.reabrir_tarefa_externa(text, text) FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.reabrir_tarefa_externa(text, text) TO service_role';
  END IF;
END
$grants$;

-- ---------------------------------------------------------------------------
-- 7) O que MUDOU nesta revisao (para quem ja aplicou a versao anterior)
-- ---------------------------------------------------------------------------
-- A primeira versao deste arquivo pontuava pela RPC `complete_external_task`
-- com corpo plano e `x-internal-secret`. O veredito do coordenador (2026-12-15)
-- e o contrato do kit mostram o caminho certo: envelope assinado com HMAC e
-- `x-timestamp`, inbox com trava por `evento_id`, ordem por `versao_dono` e
-- atraso lido do evento (`atraso_horas_uteis`), nunca recalculado.
--
--   * `complete_external_task` e `reabrir_tarefa_externa` continuam existindo
--     (o painel e chamadas antigas nao quebram), mas quem chega pelo kit usa
--     `aplicar_evento_tarefa`, que e a unica porta com as tres travas.
--   * `points_per_late_day` / `early_bonus_percent` da primeira versao sairam:
--     a perda agora e por HORA UTIL de atraso e o valor vem de
--     `tarefa_pontuacao_config` (tela para admin/manager).
--   * O estorno e por lancamento (`economy_grants.revoked_at`), nunca DELETE.