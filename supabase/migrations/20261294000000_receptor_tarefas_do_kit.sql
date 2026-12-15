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
--   5) A fila de saida do kit, para este sistema tambem publicar.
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
-- ---------------------------------------------------------------------------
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
    -- Sem fato previo para este usuario: nao credita e desfaz a trava.
    DELETE FROM public.economy_grants
     WHERE user_id = p_user_id AND kind = p_kind
       AND source_id = p_source_id AND credit = p_credit;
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

    v_multiplicador := COALESCE(v_multiplicador, 1.0);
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

COMMENT ON FUNCTION public.economy_credit(uuid, text, text, text, integer) IS
  'Credita uma vez por evento (economy_grants). O XP leva o bonus do combo vigente do dia, decidido no servidor e limitado a 2x o valor autorizado.';

REVOKE ALL ON FUNCTION public.economy_credit(uuid, text, text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.economy_credit(uuid, text, text, text, integer) TO authenticated, service_role;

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

-- ---------------------------------------------------------------------------
-- 1.1) Parametros da regra de pontuacao — em tela, decididos pelo dono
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
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid
);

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

-- A tela grava por aqui: um registro so (id = true), so admin/manager.
CREATE OR REPLACE FUNCTION public.tarefa_pontuacao_salvar(
  p_xp_padrao integer,
  p_coins_padrao integer,
  p_xp_por_hora_util_atraso integer,
  p_bonus_antecipacao_percent integer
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
    atualizado_em, atualizado_por
  ) VALUES (
    true, p_xp_padrao, p_coins_padrao, p_xp_por_hora_util_atraso, p_bonus_antecipacao_percent,
    now(), auth.uid()
  )
  ON CONFLICT (id) DO UPDATE
    SET xp_padrao = EXCLUDED.xp_padrao,
        coins_padrao = EXCLUDED.coins_padrao,
        xp_por_hora_util_atraso = EXCLUDED.xp_por_hora_util_atraso,
        bonus_antecipacao_percent = EXCLUDED.bonus_antecipacao_percent,
        atualizado_em = now(),
        atualizado_por = auth.uid()
  RETURNING * INTO v_linha;
  RETURN v_linha;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tarefa_pontuacao_salvar(integer, integer, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tarefa_pontuacao_salvar(integer, integer, integer, integer) TO authenticated;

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
ALTER TABLE public.external_tasks
  ADD COLUMN IF NOT EXISTS assignee_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS points_per_late_day integer NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS early_bonus_percent integer NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS reopened_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_event text;

COMMENT ON COLUMN public.external_tasks.assignee_user_id IS
  'Quem executa a tarefa no sistema dono; e o dono da pontuacao.';
COMMENT ON COLUMN public.external_tasks.points_per_late_day IS
  'XP perdido por dia corrido de atraso na entrega.';
COMMENT ON COLUMN public.external_tasks.early_bonus_percent IS
  'Bonus de XP (por cento do xp_reward) quando a entrega vem antes do prazo.';
COMMENT ON COLUMN public.external_tasks.reopened_at IS
  'Ultima vez que o dono reabriu a tarefa; marca que a pontuacao foi desfeita.';
COMMENT ON COLUMN public.external_tasks.last_event IS
  'Ultimo evento do kit aplicado nesta linha (tarefa.criada, tarefa.concluida...).';

-- ---------------------------------------------------------------------------
-- 2) economy_reward_source com o tipo external_task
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
    -- assignee_user_id (ou o user_id legado) e so conta como fato consumado
    -- com `completed_at` preenchido. O valor sai da propria linha.
    return query
      select 'external_task'::text,
             coalesce(et.assignee_user_id, et.user_id),
             greatest(coalesce(et.xp_reward, 0), 0),
             greatest(coalesce(et.coin_reward, 0), 0)
        from public.external_tasks et
       where et.id::text = p_source_id
         and et.completed_at is not null
         and et.status in ('on_time', 'late');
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
-- 3) aplicar_evento_tarefa — a transacao inteira de um evento do kit
-- ---------------------------------------------------------------------------
-- Chamada pela edge `eventos-inbox` depois de conferir a assinatura HMAC do kit.
-- Devolve `aplicado = false` quando o evento nao muda nada:
--   * reentrega (`evento_id` ja no inbox)          -> motivo `repetido`;
--   * eventos de versao menor/igual da ja aplicada -> motivo `fora_de_ordem`
--     (a entrega nao garante ordem; vale o maior `versao_dono`);
--   * evento que este sistema nao consome          -> motivo `ignorado`.
--
-- Regras (DD-88 + planilha do dono):
--   * `tarefa.criada`    abre a linha em `pending`; nao pontua.
--   * `tarefa.concluida` pontua. Atraso vem do DESTE evento (`atraso_horas_uteis`),
--     nunca recalculado aqui. `origem = 'propria'` nao pontua (nem ganha nem perde).
--   * `tarefa.atrasada`  penalidade DIARIA: perde `xp_por_hora_util_atraso x
--     atraso_horas_uteis`, uma vez por dia util (chave `dia`), com trilha em
--     `task_penalties`. O XP cai do perfil; a perda fica registrada.
--   * `tarefa.reaberta` / `tarefa.cancelada` estornam o que foi pago — por
--     lancamento (`economy_grants.revoked_at`), nada e apagado.
--
-- Toda pontuacao passa por `economy_credit`, cuja reserva em `economy_grants` e
-- revogavel: reabrir e entregar de novo volta a pagar uma vez so.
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
  v_dono uuid := NULLIF(p_ids ->> 'tarefa_dono_id', '')::uuid;
  v_versao integer := NULLIF(p_dados ->> 'versao_dono', '')::integer;
  v_versao_aplicada integer;
  v_task public.external_tasks%ROWTYPE;
  v_cfg public.tarefa_pontuacao_config;
  v_origem_tarefa text;
  v_sistema text;
  v_colab uuid;
  v_user uuid;
  v_horas numeric;
  v_dias integer;
  v_exato boolean;
  v_dia date;
  v_pen_kind text;
  v_pen_source text;
  v_xp_base integer;
  v_coins integer;
  v_bonus integer;
  v_grant jsonb;
  v_efeito jsonb;
  v_ja bigint;
BEGIN
  -- Trava 1: o mesmo evento reenviado responde e nao faz nada.
  INSERT INTO public.evento_inbox AS ei (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (p_evento_id, p_tipo, p_origem, p_ocorrido_em,
          COALESCE(p_ids, '{}'::jsonb), COALESCE(p_dados, '{}'::jsonb))
  ON CONFLICT (evento_id) DO NOTHING;
  GET DIAGNOSTICS v_ja = ROW_COUNT;
  IF v_ja = 0 THEN
    RETURN jsonb_build_object('aplicado', false, 'motivo', 'repetido');
  END IF;

  IF p_tipo NOT IN ('tarefa.criada', 'tarefa.concluida', 'tarefa.cancelada',
                    'tarefa.reaberta', 'tarefa.atrasada') THEN
    RETURN jsonb_build_object('aplicado', false, 'motivo', 'ignorado', 'tipo', p_tipo);
  END IF;

  IF v_dono IS NULL OR v_versao IS NULL THEN
    RAISE EXCEPTION 'envelope sem ids.tarefa_dono_id ou dados.versao_dono'
      USING ERRCODE = '22023';
  END IF;

  -- Trava 3: ordem por versao_dono (vale o maior).
  SELECT e.versao_aplicada INTO v_versao_aplicada
    FROM public.tarefa_evento_estado e
   WHERE e.tarefa_dono_id = v_dono;

  IF v_versao_aplicada IS NOT NULL AND v_versao <= v_versao_aplicada THEN
    RETURN jsonb_build_object(
      'aplicado', false, 'motivo', 'fora_de_ordem',
      'versao_dono', v_versao, 'versao_aplicada', v_versao_aplicada
    );
  END IF;

  SELECT * INTO v_cfg FROM public.tarefa_pontuacao_config WHERE id;
  v_cfg := COALESCE(v_cfg, ROW(true, 50, 25, 10, 10, now(), NULL)::public.tarefa_pontuacao_config);

  v_origem_tarefa := NULLIF(p_dados ->> 'origem', '');
  v_sistema := COALESCE(NULLIF(p_dados ->> 'sistema_dono', ''), NULLIF(p_origem, ''), 'promo-tarefas');
  v_colab := NULLIF(COALESCE(p_ids ->> 'dp_colaborador_id',
                             p_dados ->> 'responsavel_colaborador_id'), '')::uuid;
  v_horas := NULLIF(p_dados ->> 'atraso_horas_uteis', '')::numeric;
  v_dias := NULLIF(p_dados ->> 'dias_uteis_atraso', '')::integer;

  -- O responsavel e colaborador do DP; o vinculo e o e-mail no perfil do Gifts.
  IF v_colab IS NOT NULL THEN
    SELECT pr.id INTO v_user FROM public.profiles pr WHERE pr.id = v_colab LIMIT 1;
    IF v_user IS NULL THEN
      SELECT pr.id INTO v_user
        FROM public.profiles pr
        JOIN public.colaboradores c ON lower(c.email) = lower(pr.email)
       WHERE c.id = v_colab
       LIMIT 1;
    END IF;
  END IF;

  SELECT * INTO v_task
    FROM public.external_tasks et
   WHERE et.tarefa_dono_id = v_dono
   FOR UPDATE;

  v_efeito := jsonb_build_object('tipo', p_tipo, 'versao_dono', v_versao);

  IF p_tipo = 'tarefa.criada' THEN
    INSERT INTO public.external_tasks AS et (
      external_system, external_id, title, user_id, user_email, assignee_user_id,
      deadline_at, xp_reward, coin_reward, tarefa_dono_id, versao_dono, origem_tarefa,
      metadata, status, last_event, last_evento_id
    ) VALUES (
      v_sistema, v_dono::text, COALESCE(NULLIF(p_dados ->> 'titulo', ''), 'Tarefa'),
      v_user, COALESCE(t.user_email, ''),
      v_user, NULLIF(p_dados ->> 'prazo', '')::timestamptz,
      v_cfg.xp_padrao, v_cfg.coins_padrao,
      v_dono, v_versao, v_origem_tarefa,
      jsonb_build_object('evento', p_dados), 'pending', p_tipo, p_evento_id
    )
    ON CONFLICT (external_system, external_id) DO UPDATE
      SET title = COALESCE(NULLIF(EXCLUDED.title, ''), et.title),
          assignee_user_id = COALESCE(EXCLUDED.assignee_user_id, et.assignee_user_id),
          user_id = COALESCE(EXCLUDED.user_id, et.user_id),
          deadline_at = COALESCE(EXCLUDED.deadline_at, et.deadline_at),
          tarefa_dono_id = EXCLUDED.tarefa_dono_id,
          versao_dono = EXCLUDED.versao_dono,
          origem_tarefa = COALESCE(EXCLUDED.origem_tarefa, et.origem_tarefa),
          last_event = EXCLUDED.last_event,
          last_evento_id = EXCLUDED.last_evento_id,
          updated_at = now()
    RETURNING et.id INTO v_task.id;

    v_efeito := v_efeito || jsonb_build_object('external_task_id', v_task.id, 'user_id', v_user);

  ELSIF p_tipo = 'tarefa.atrasada' THEN
    -- Penalidade diaria: sem perfil vinculado nao ha de quem descontar.
    v_xp_base := 0;
    IF v_user IS NOT NULL AND COALESCE(v_origem_tarefa, 'propria') <> 'propria' THEN
      v_xp_base := LEAST(v_cfg.xp_padrao, GREATEST(
        ROUND(COALESCE(v_horas, 0) * v_cfg.xp_por_hora_util_atraso)::integer, 0));
    END IF;

    IF v_task.id IS NOT NULL THEN
      -- Uma vez por dia util por tarefa: `dia` entra na chave da reserva.
      v_dia := COALESCE(NULLIF(p_dados ->> 'dia', '')::timestamptz,
                        (p_ocorrido_em AT TIME ZONE 'America/Sao_Paulo')::date)::date;
      UPDATE public.external_tasks
         SET metadata = et.metadata || jsonb_build_object('ultimo_atraso', p_dados),
             last_event = p_tipo,
             last_evento_id = p_evento_id,
             updated_at = now()
        FROM public.external_tasks et
       WHERE et.id = v_task.id;
    END IF;

    IF v_xp_base > 0 THEN
      v_pen_kind := 'tarefa_atraso_dia';
      v_pen_source := v_dono::text || ':' || COALESCE(v_dia, current_date)::text;
      IF v_task.id IS NOT NULL THEN
        SELECT to_jsonb(c) INTO v_grant
          FROM public.economy_credit(v_user, v_pen_kind, v_pen_source, 'xp', -v_xp_base) c;
        IF NOT COALESCE((v_grant ->> 'already')::boolean, false) THEN
          UPDATE public.profiles
             SET xp = GREATEST(0, xp - v_xp_base), updated_at = now()
           WHERE id = v_user;
          INSERT INTO public.task_penalties (user_id, task_score_id, penalty_type, xp_deducted, reason)
          VALUES (v_user, NULL, 'late', v_xp_base,
                  'Tarefa externa (' || v_sistema || '): '
                  || COALESCE(NULLIF(p_dados ->> 'titulo', ''), v_task.title)
                  || ' - atraso de ' || COALESCE(v_horas, 0) || ' hora(s) util(eis) em '
                  || COALESCE(v_dia, current_date));
        END IF;
      END IF;
    END IF;

    v_efeito := v_efeito || jsonb_build_object(
      'external_task_id', v_task.id, 'user_id', v_user, 'xp_penalty', v_xp_base,
      'atraso_horas_uteis', v_horas, 'dias_uteis_atraso', v_dias);

  ELSIF p_tipo = 'tarefa.concluida' THEN
    -- Tarefa que este sistema nunca viu chegar: falha visivel (o dono reenvia).
    IF v_task.id IS NULL THEN
      RAISE EXCEPTION 'task_not_found: %', v_dono USING ERRCODE = 'P0002';
    END IF;

    IF COALESCE(v_origem_tarefa, v_task.origem_tarefa, 'propria') = 'propria' THEN
      -- Regra do dono: tarefa propria nao da ponto nem penalidade.
      UPDATE public.external_tasks
         SET status = 'done', completed_at = now(), tarefa_dono_id = v_dono,
             versao_dono = v_versao, origem_tarefa = COALESCE(v_origem_tarefa, origem_tarefa),
             last_event = p_tipo, last_evento_id = p_evento_id, updated_at = now()
       WHERE id = v_task.id;
      v_efeito := v_efeito || jsonb_build_object(
        'external_task_id', v_task.id, 'pontuou', false, 'motivo', 'origem_propria');
    ELSIF v_user IS NULL THEN
      RAISE EXCEPTION 'sem_responsavel: %', v_dono USING ERRCODE = 'P0002';
    ELSE
      v_exato := v_horas IS NOT NULL AND v_horas = 0;

      IF v_exato THEN
        v_bonus := LEAST(ROUND(v_cfg.xp_padrao * v_cfg.bonus_antecipacao_percent / 100.0)::integer,
                         v_cfg.xp_padrao);
        v_coins := v_cfg.coins_padrao;
      ELSE
        v_bonus := 0;
        v_coins := CASE WHEN v_horas IS NULL THEN v_cfg.coins_padrao
                        ELSE GREATEST(v_cfg.coins_padrao / 2, 0) END;
      END IF;

      UPDATE public.external_tasks
         SET status = 'done',
             completed_at = COALESCE(NULLIF(p_dados ->> 'concluida_em', '')::timestamptz, now()),
             user_id = v_user, assignee_user_id = COALESCE(assignee_user_id, v_user),
             tarefa_dono_id = v_dono, versao_dono = v_versao,
             origem_tarefa = COALESCE(v_origem_tarefa, origem_tarefa),
             deadline_at = COALESCE(NULLIF(p_dados ->> 'prazo', '')::timestamptz, deadline_at),
             metadata = metadata || jsonb_build_object(
               'ultima_conclusao', jsonb_build_object(
                 'atraso_horas_uteis', v_horas, 'versao_dono', v_versao)),
             last_event = p_tipo, last_evento_id = p_evento_id, updated_at = now()
       WHERE id = v_task.id;

      SELECT to_jsonb(c) INTO v_grant
        FROM public.economy_credit(v_user, 'external_task', v_dono::text, 'xp', v_bonus) c;
      IF v_coins > 0 THEN
        PERFORM public.economy_credit(v_user, 'external_task', v_dono::text, 'coins', 0);
        UPDATE public.profiles
           SET coins = coins + v_coins, updated_at = now()
         WHERE id = v_user;
      END IF;
      UPDATE public.profiles
         SET quests_completed = quests_completed + 1, updated_at = now()
       WHERE id = v_user;

      v_efeito := v_efeito || jsonb_build_object(
        'external_task_id', v_task.id, 'user_id', v_user, 'pontuou', true,
        'xp_earned', COALESCE((v_grant ->> 'xp')::integer, 0),
        'early_bonus', v_bonus, 'coins_earned', v_coins,
        'late_hours', COALESCE(v_horas, 0), 'is_late', NOT v_exato,
        'already', COALESCE((v_grant ->> 'already')::boolean, false));
    END IF;

  ELSIF p_tipo IN ('tarefa.reaberta', 'tarefa.cancelada') THEN
    -- `tarefa.cancelada` tambem e final: estorna o que a conclusao pagou.
    IF v_task.id IS NOT NULL THEN
      IF v_task.completed_at IS NOT NULL AND v_user IS NOT NULL THEN
        UPDATE public.profiles p
           SET xp = GREATEST(0, p.xp - COALESCE(r.xp, 0)),
               coins = GREATEST(0, p.coins - COALESCE(r.coins, 0)),
               updated_at = now()
          FROM (SELECT
                  SUM(CASE WHEN g.credit = 'xp' THEN g.amount ELSE 0 END) AS xp,
                  SUM(CASE WHEN g.credit = 'coins' THEN g.amount ELSE 0 END) AS coins
                  FROM public.economy_grants g
                 WHERE g.user_id = v_user
                   AND g.kind = 'external_task'
                   AND g.source_id = v_dono::text
                   AND g.revoked_at IS NULL) r
         WHERE p.id = v_user;

        UPDATE public.economy_grants g
           SET revoked_at = now(),
               revoke_reason = p_tipo || ' v' || v_versao,
               amount = 0
         WHERE g.user_id = v_user
           AND g.kind = 'external_task'
           AND g.source_id = v_dono::text
           AND g.revoked_at IS NULL;
      END IF;

      UPDATE public.external_tasks et
         SET status = CASE WHEN p_tipo = 'tarefa.cancelada' THEN 'cancelled' ELSE 'pending' END,
             completed_at = NULL,
             reopened_at = now(),
             tarefa_dono_id = v_dono,
             versao_dono = v_versao,
             last_event = p_tipo,
             last_evento_id = p_evento_id,
             updated_at = now()
       WHERE et.id = v_task.id;
    END IF;

    v_efeito := v_efeito || jsonb_build_object(
      'external_task_id', v_task.id,
      'desfez_pontuacao', v_task.completed_at IS NOT NULL);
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

  RETURN jsonb_build_object('aplicado', true, 'motivo', 'aplicado') || v_efeito;
END;
$fn$;

REVOKE ALL ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb) TO service_role;
-- ---------------------------------------------------------------------------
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