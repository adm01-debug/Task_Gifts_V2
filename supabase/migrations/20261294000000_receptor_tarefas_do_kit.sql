-- ============================================================================
-- Receptor de `tarefa.*` do kit promo-tarefas (DD-88)
-- ============================================================================
-- A TAREFA do coordenador no mural (2026-12-14 19:31) apontou: o Task Gifts e
-- destino dos eventos `tarefa.concluida` / `tarefa.atrasada` / `tarefa.reaberta`
-- e nao tinha receptor. O caminho certo ja existia e nao tinha chamador:
-- `external_tasks` + `complete_external_task`. Esta migration fecha a lacuna
-- sem recriar nada:
--
--   1) `external_tasks` ganha as colunas de vinculo do evento (quem executa e
--      as regras de pontuacao), sem alterar o que ja existia.
--   2) `economy_reward_source` ganha o tipo `external_task`: o valor vem da
--      propria linha, nunca do cliente.
--   3) `complete_external_task` passa a creditar pela economia do servidor
--      (`economy_credit`), o que da idempotencia de graca (reentrega do mesmo
--      evento nao paga duas vezes) e substitui o UPDATE cru em `profiles`.
--   4) Perda de pontos POR DIA de atraso (planilha do dono: "Tarefas atrasadas
--      consomem pontos diariamente") e bonus por entrega antecipada.
--   5) `reabrir_tarefa_externa` desfaz o credito quando chega `tarefa.reaberta`.
--
-- O Task Gifts NAO cria tarefa: quem cria e o sistema dono (kit/Zapp). A linha
-- nasce em `pending` por `registrar_tarefa_externa` e so pontua na conclusao.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) Colunas de vinculo do evento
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
