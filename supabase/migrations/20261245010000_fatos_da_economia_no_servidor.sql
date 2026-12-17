-- 07-fato-da-economia-forjavel-pelo-cliente, parte 2: trilhas, desafios,
-- missoes, onboarding e eventos sazonais.
--
-- O valor do credito ja vinha do servidor (`economy_reward_source`), mas o
-- FATO ainda era escrito pelo cliente: qualquer usuario autenticado podia
-- inserir/atualizar a linha que prova "concluí o modulo", "meu desafio chegou
-- a meta", "meu progresso de missao e X" e entao pedir o premio. Estas RPCs
-- decidem o fato no banco; as tabelas passam a ser somente leitura.
--
-- Mesma receita da parte 1 (`20261243010000_conquista_desbloqueada_no_servidor.sql`):
-- funcoes SECURITY DEFINER, validacao com auth.uid(), retorno jsonb e
-- REVOKE/GRANT + DROP das policies de escrita.

-- ---------------------------------------------------------------------------
-- 0) Catalogo de desafios semanais. Antes vivia so no TypeScript, entao meta e
--    premio de cada desafio vinham do cliente.
-- ---------------------------------------------------------------------------
create table if not exists public.challenge_templates (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  title text not null,
  description text,
  icon text,
  target integer not null default 1,
  xp_reward integer not null default 0,
  coin_reward integer not null default 0,
  difficulty text not null default 'easy',
  created_at timestamp with time zone not null default now(),
  constraint challenge_templates_unique unique (type, title),
  constraint challenge_templates_difficulty check (difficulty in ('easy', 'medium', 'hard'))
);

alter table public.challenge_templates enable row level security;
revoke insert, update, delete, truncate, references, trigger on public.challenge_templates from authenticated, anon;
grant select on public.challenge_templates to authenticated;
drop policy if exists "Users can read challenge templates" on public.challenge_templates;
create policy "Users can read challenge templates"
  on public.challenge_templates for select to authenticated using (true);

insert into public.challenge_templates (type, title, description, icon, target, xp_reward, coin_reward, difficulty) values
    ('feedback', 'Semana do feedback', 'Envie 3 feedbacks construtivos para colegas', '💬', 3, 50, 25, 'easy'),
    ('feedback', 'Mestre do feedback', 'Envie 5 feedbacks para diferentes pessoas', '🎯', 5, 100, 50, 'medium'),
    ('learning', 'Aprendiz dedicado', 'Complete 2 módulos de trilhas de aprendizado', '📚', 2, 75, 30, 'easy'),
    ('learning', 'Maratona do conhecimento', 'Complete 5 módulos de trilhas', '🧠', 5, 150, 75, 'hard'),
    ('checkin', 'Presente & pontual', 'Faça check-in pontual 5 dias seguidos', '⏰', 5, 80, 40, 'medium'),
    ('kudos', 'Reconhecedor', 'Dê 3 kudos para colegas', '⭐', 3, 45, 20, 'easy'),
    ('kudos', 'Embaixador da gratidão', 'Dê 7 kudos durante a semana', '🌟', 7, 120, 60, 'hard'),
    ('goal', 'Foco nos resultados', 'Atualize o progresso de 2 OKRs', '🎯', 2, 60, 30, 'easy'),
    ('streak', 'Fogo ardente', 'Mantenha um streak de 7 dias', '🔥', 7, 100, 50, 'medium'),
    ('pdi', 'Desenvolvedor pessoal', 'Complete 1 ação do seu PDI', '📈', 1, 70, 35, 'medium')
on conflict (type, title) do nothing;
-- ---------------------------------------------------------------------------
-- 1) Catalogo de economia: a conclusao da trilha passa a ter fonte de verdade
--    no banco (antes o premio de `learning_trails` nunca era creditado, porque
--    `economy_reward_source('trail', ...)` so conhecia modulo).
-- ---------------------------------------------------------------------------
create or replace function public.economy_reward_source(p_kind text, p_source_id text)
returns table(event_kind text, owner_id uuid, xp_amount integer, coin_amount integer)
language plpgsql
stable security definer
set search_path to 'public'
as $$
begin
  if p_kind = 'achiev' then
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
  else
    raise exception 'evento de economia desconhecido: %', p_kind
      using hint = 'use achiev, seasonal, quest, mission, checkin, kudos, duel, onboard, trail ou trail_finish';
  end if;
end $$;
-- ---------------------------------------------------------------------------
-- 2) TRILHAS
-- ---------------------------------------------------------------------------
create or replace function public.enroll_in_trail(p_trail_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_linha public.trail_enrollments;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if not exists (select 1 from public.learning_trails lt where lt.id = p_trail_id) then
    return jsonb_build_object('success', false, 'reason', 'unknown_trail');
  end if;

  select * into v_linha
    from public.trail_enrollments te
   where te.user_id = v_user and te.trail_id = p_trail_id
   order by te.started_at
   limit 1;

  if v_linha.id is null then
    insert into public.trail_enrollments (user_id, trail_id)
    values (v_user, p_trail_id)
    returning * into v_linha;
  end if;

  return jsonb_build_object('success', true, 'enrollment', to_jsonb(v_linha));
end $$;

-- O trigger `trail_enrollments_progresso_real` recalcula `progress_percent` a
-- partir de module_progress: aqui so se provoca o recalculo e, se a trilha
-- fechou agora, credita o premio dela (antes o premio nunca saia porque a
-- fonte de economia nao conhecia matricula).
create or replace function public.sync_trail_progress(p_trail_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_linha public.trail_enrollments;
  v_antes timestamp with time zone;
  v_xp integer := 0;
  v_coins integer := 0;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  select * into v_linha
    from public.trail_enrollments te
   where te.user_id = v_user and te.trail_id = p_trail_id;

  if v_linha.id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_enrollment');
  end if;

  v_antes := v_linha.completed_at;

  update public.trail_enrollments
     set progress_percent = progress_percent
   where id = v_linha.id
  returning * into v_linha;

  if v_linha.completed_at is not null and (v_antes is null or v_antes <> v_linha.completed_at) then
    select amount into v_xp from public.add_xp(v_user, 'trail_finish', v_linha.id::text, 0);
    select coins into v_coins from public.add_coins(v_user, 'trail_finish', v_linha.id::text);
  end if;

  return jsonb_build_object(
    'success', true,
    'enrollment', to_jsonb(v_linha),
    'just_completed', (v_linha.completed_at is not null and v_antes is null),
    'xp', coalesce(v_xp, 0),
    'coins', coalesce(v_coins, 0)
  );
end $$;

create or replace function public.start_trail_module(p_module_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_trail uuid;
  v_linha public.module_progress;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  select tm.trail_id into v_trail from public.trail_modules tm where tm.id = p_module_id;
  if v_trail is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_module');
  end if;
  if not exists (
    select 1 from public.trail_enrollments te
     where te.user_id = v_user and te.trail_id = v_trail
  ) then
    return jsonb_build_object('success', false, 'reason', 'not_enrolled');
  end if;

  select * into v_linha
    from public.module_progress mp
   where mp.user_id = v_user and mp.module_id = p_module_id
   order by mp.started_at
   limit 1;

  if v_linha.id is null then
    insert into public.module_progress (user_id, module_id, attempts)
    values (v_user, p_module_id, 1)
    returning * into v_linha;
  else
    update public.module_progress
       set attempts = coalesce(attempts, 0) + 1
     where id = v_linha.id
    returning * into v_linha;
  end if;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $$;

create or replace function public.complete_trail_module(p_module_id uuid, p_score integer default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_trail uuid;
  v_linha public.module_progress;
  v_xp integer := 0;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  select tm.trail_id into v_trail from public.trail_modules tm where tm.id = p_module_id;
  if v_trail is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_module');
  end if;
  if not exists (
    select 1 from public.trail_enrollments te
     where te.user_id = v_user and te.trail_id = v_trail
  ) then
    return jsonb_build_object('success', false, 'reason', 'not_enrolled');
  end if;

  select * into v_linha
    from public.module_progress mp
   where mp.user_id = v_user and mp.module_id = p_module_id
   order by mp.started_at
   limit 1;

  if v_linha.id is null then
    insert into public.module_progress (user_id, module_id, attempts)
    values (v_user, p_module_id, 1)
    returning * into v_linha;
  end if;

  -- Nao sincroniza a matricula aqui: quem fecha a trilha e
  -- `sync_trail_progress(100)`, chamada pelo front ao atualizar o progresso.
  -- Sincronizar aqui marcaria `completed_at` cedo e o front pularia auditoria,
  -- missao, conquistas e certificado (que ele so roda quando conclui agora).
  if v_linha.completed_at is not null then
    return jsonb_build_object(
      'success', true,
      'already', true,
      'progress', to_jsonb(v_linha),
      'xp', 0
    );
  end if;

  update public.module_progress
     set completed_at = now(),
         score = greatest(0, least(100, coalesce(p_score, score)))
   where id = v_linha.id
  returning * into v_linha;

  -- O XP do modulo vem de `trail_modules.xp_reward`, nunca do chamador.
  select amount into v_xp from public.add_xp(v_user, 'trail', p_module_id::text, 0);

  return jsonb_build_object(
    'success', true,
    'already', false,
    'progress', to_jsonb(v_linha),
    'xp', coalesce(v_xp, 0)
  );
end $$;
-- ---------------------------------------------------------------------------
-- 3) DESAFIOS SEMANAIS
-- ---------------------------------------------------------------------------
-- Sorteia 1 facil + 1 medio + 1 dificil do catalogo e expira todo mundo no fim
-- da semana de Sao Paulo. Antes o sorteio, a meta e o premio vinham do cliente.
create or replace function public.refresh_weekly_challenges()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_inicio timestamp with time zone;
  v_fim timestamp with time zone;
  v_dif text;
  v_tpl public.challenge_templates;
  v_criados integer := 0;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  v_inicio := date_trunc('week', (now() at time zone 'America/Sao_Paulo')) at time zone 'America/Sao_Paulo';
  v_fim := v_inicio + interval '7 days';

  update public.user_challenges
     set is_active = false
   where user_id = v_user
     and is_active
     and expires_at <= now();

  if exists (
    select 1 from public.user_challenges uc
     where uc.user_id = v_user and uc.is_active and uc.expires_at > now()
  ) then
    return jsonb_build_object('success', true, 'created', 0, 'reason', 'already_active');
  end if;

  foreach v_dif in array array['easy', 'medium', 'hard'] loop
    select * into v_tpl
      from public.challenge_templates ct
     where ct.difficulty = v_dif
     order by random()
     limit 1;

    if v_tpl.id is null then
      continue;
    end if;

    insert into public.user_challenges (
      user_id, type, title, description, icon, target, current,
      xp_reward, coin_reward, difficulty, is_active, expires_at
    ) values (
      v_user, v_tpl.type, v_tpl.title, v_tpl.description, v_tpl.icon,
      v_tpl.target, 0, v_tpl.xp_reward, v_tpl.coin_reward,
      v_tpl.difficulty, true, v_fim
    );
    v_criados := v_criados + 1;
  end loop;

  return jsonb_build_object(
    'success', true,
    'created', v_criados,
    'expires_at', v_fim,
    'challenges', coalesce((
      select jsonb_agg(to_jsonb(uc) order by uc.created_at, uc.id)
        from public.user_challenges uc
       where uc.user_id = v_user and uc.is_active and uc.expires_at > now()
    ), '[]'::jsonb)
  );
end $$;

create or replace function public.advance_challenge(p_type text, p_increment integer default 1)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_linha public.user_challenges;
  v_xp integer := 0;
  v_coins integer := 0;
  v_antigo integer := 0;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if p_increment is null or p_increment <= 0 then
    return jsonb_build_object('success', false, 'reason', 'invalid_increment');
  end if;

  -- Um desafio por tipo, o primeiro ainda nao concluido: mesmo contrato do
  -- antigo updateChallengeProgress do front (que pegava o primeiro ativo com
  -- current < target). Sem esse limite, um incremento fecharia varios desafios
  -- do mesmo tipo de uma vez e pagaria premios que o usuario nao conquistou.
  select * into v_linha
    from public.user_challenges uc
   where uc.user_id = v_user
     and uc.type = p_type
     and uc.is_active
     and uc.expires_at > now()
     and coalesce(uc.current, 0) < uc.target
   order by uc.created_at, uc.id
   limit 1;

  if v_linha.id is null then
    return jsonb_build_object('success', true, 'challenge', null, 'completed', false, 'credits', '[]'::jsonb);
  end if;

  v_antigo := coalesce(v_linha.current, 0);

  update public.user_challenges
     set current = least(target, coalesce(current, 0) + p_increment),
         completed_at = case
           when coalesce(current, 0) + p_increment >= target and completed_at is null then now()
           else completed_at
         end,
         is_active = case
           when coalesce(current, 0) + p_increment >= target then false
           else is_active
         end
   where id = v_linha.id
  returning * into v_linha;

  -- Premio do desafio so sai quando a meta foi atingida; `add_xp`/`add_coins`
  -- conferem o fato (`user_challenges.completed_at`) e travam repeticao.
  if v_linha.completed_at is not null and v_antigo < v_linha.target then
    select amount into v_xp from public.add_xp(v_user, 'challenge', v_linha.id::text, 0);
    select coins into v_coins from public.add_coins(v_user, 'challenge', v_linha.id::text);
  end if;

  return jsonb_build_object(
    'success', true,
    'challenge', to_jsonb(v_linha),
    'completed', v_linha.completed_at is not null,
    'credits', case
      when coalesce(v_xp, 0) > 0 or coalesce(v_coins, 0) > 0
        then jsonb_build_array(jsonb_build_object(
          'challenge_id', v_linha.id,
          'xp', coalesce(v_xp, 0),
          'coins', coalesce(v_coins, 0)
        ))
      else '[]'::jsonb
    end
  );
end $$;

create or replace function public.reset_weekly_challenges()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  update public.user_challenges
     set is_active = false
   where user_id = v_user and is_active;

  return jsonb_build_object('success', true);
end $$;
-- ---------------------------------------------------------------------------
-- 4) MISSOES
-- ---------------------------------------------------------------------------
-- O periodo (dia/semana/mes) e calculado no banco em America/Sao_Paulo. Antes
-- o cliente mandava period_start/period_end e podia inventar progresso.
create or replace function public.mission_period(p_cadence text)
returns table(period_start date, period_end date)
language sql
stable
set search_path to 'public'
as $$
  select case
           when p_cadence = 'daily' then (now() at time zone 'America/Sao_Paulo')::date
           when p_cadence = 'weekly' then date_trunc('week', (now() at time zone 'America/Sao_Paulo'))::date
           else date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date
         end,
         case
           when p_cadence = 'daily' then (now() at time zone 'America/Sao_Paulo')::date
           when p_cadence = 'weekly' then (date_trunc('week', (now() at time zone 'America/Sao_Paulo')) + interval '6 days')::date
           else (date_trunc('month', (now() at time zone 'America/Sao_Paulo')) + interval '1 month - 1 day')::date
         end;
$$;

create or replace function public.ensure_mission_progress(p_user_id uuid, p_mission_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_chamador uuid := auth.uid();
  v_missao public.department_missions;
  v_ini date;
  v_fim date;
  v_linha public.user_mission_progress;
begin
  if v_chamador is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  select * into v_missao from public.department_missions m where m.id = p_mission_id;
  if v_missao.id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_mission');
  end if;

  -- Progresso de outro usuario so nas metricas em que um colega dispara o fato
  -- (kudos, quest). Fora isso, ninguem escreve progresso alheio.
  if p_user_id <> v_chamador and v_missao.metric_key not in ('kudos_given', 'kudos_received', 'quest_completed') then
    return jsonb_build_object('success', false, 'reason', 'forbidden_user');
  end if;

  select mp.period_start, mp.period_end into v_ini, v_fim
    from public.mission_period(v_missao.frequency::text) mp;

  select * into v_linha
    from public.user_mission_progress ump
   where ump.user_id = p_user_id
     and ump.mission_id = p_mission_id
     and ump.period_start = v_ini;

  if v_linha.id is null then
    insert into public.user_mission_progress (user_id, mission_id, period_start, period_end, current_value)
    values (p_user_id, p_mission_id, v_ini, v_fim, 0)
    returning * into v_linha;
  end if;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $$;

create or replace function public.open_mission_progress(p_mission_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  return public.ensure_mission_progress(v_user, p_mission_id);
end $$;

create or replace function public.advance_mission(p_user_id uuid, p_metric_key text, p_increment integer default 1)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_chamador uuid := auth.uid();
  v_missao public.department_missions;
  v_aberto jsonb;
  v_linha public.user_mission_progress;
  v_afetados integer := 0;
begin
  if v_chamador is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if p_increment is null or p_increment <= 0 then
    return jsonb_build_object('success', false, 'reason', 'invalid_increment');
  end if;
  if p_user_id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_user');
  end if;

  for v_missao in
    select * from public.department_missions m
     where m.metric_key = p_metric_key
       and m.is_active
  loop
    -- Reaproveita a mesma guarda de `ensure_mission_progress`.
    if p_user_id <> v_chamador and v_missao.metric_key not in ('kudos_given', 'kudos_received', 'quest_completed') then
      return jsonb_build_object('success', false, 'reason', 'forbidden_user');
    end if;

    v_aberto := public.ensure_mission_progress(p_user_id, v_missao.id);
    if not (v_aberto->>'success')::boolean then
      return v_aberto;
    end if;

    select * into v_linha
      from public.user_mission_progress ump
     where ump.id = (v_aberto->'progress'->>'id')::uuid;

    if v_linha.completed_at is not null then
      continue;
    end if;

    update public.user_mission_progress
       set current_value = least(v_missao.target_value, coalesce(current_value, 0) + p_increment),
           completed_at = case
             when coalesce(current_value, 0) + p_increment >= v_missao.target_value then now()
             else completed_at
           end
     where id = v_linha.id;

    v_afetados := v_afetados + 1;
  end loop;

  return jsonb_build_object('success', true, 'updated', v_afetados);
end $$;
-- ---------------------------------------------------------------------------
-- 5) ONBOARDING
-- ---------------------------------------------------------------------------
create or replace function public.ensure_onboarding_progress(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_chamador uuid := auth.uid();
  v_linha public.onboarding_progress;
begin
  if v_chamador is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if p_user_id is null or p_user_id <> v_chamador then
    return jsonb_build_object('success', false, 'reason', 'forbidden_user');
  end if;

  select * into v_linha from public.onboarding_progress op where op.user_id = p_user_id;

  if v_linha.id is null then
    insert into public.onboarding_progress (user_id)
    values (p_user_id)
    returning * into v_linha;
  end if;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $$;

create or replace function public.init_onboarding_progress()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  return public.ensure_onboarding_progress(auth.uid());
end $$;

create or replace function public.complete_onboarding_step(p_step_id text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_linha public.onboarding_progress;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if p_step_id is null or not exists (
    select 1 from public.onboarding_step_rewards() r where r.step_id = p_step_id
  ) then
    return jsonb_build_object('success', false, 'reason', 'unknown_step');
  end if;

  perform public.ensure_onboarding_progress(v_user);

  update public.onboarding_progress
     set completed_steps = case
           when p_step_id = any (coalesce(completed_steps, '{}'::text[])) then coalesce(completed_steps, '{}'::text[])
           else array_append(coalesce(completed_steps, '{}'::text[]), p_step_id)
         end,
         current_step = least(
           (case
              when p_step_id = any (coalesce(completed_steps, '{}'::text[])) then cardinality(coalesce(completed_steps, '{}'::text[]))
              else cardinality(coalesce(completed_steps, '{}'::text[])) + 1
            end),
           (select count(*) - 1 from public.onboarding_step_rewards())
         ),
         completed_at = case
           when (case
                   when p_step_id = any (coalesce(completed_steps, '{}'::text[])) then cardinality(coalesce(completed_steps, '{}'::text[]))
                   else cardinality(coalesce(completed_steps, '{}'::text[])) + 1
                 end) >= (select count(*) from public.onboarding_step_rewards())
           then coalesce(completed_at, now())
           else completed_at
         end
   where user_id = v_user
  returning * into v_linha;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $$;

create or replace function public.claim_onboarding_step_reward(p_step_id text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_linha public.onboarding_progress;
  v_xp integer;
  v_coins integer;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if p_step_id is null or not exists (
    select 1 from public.onboarding_step_rewards() r where r.step_id = p_step_id
  ) then
    return jsonb_build_object('success', false, 'reason', 'unknown_step');
  end if;

  select * into v_linha from public.onboarding_progress op where op.user_id = v_user;
  if v_linha.id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_onboarding');
  end if;
  if not (p_step_id = any (coalesce(v_linha.completed_steps, '{}'::text[]))) then
    return jsonb_build_object('success', false, 'reason', 'step_not_completed');
  end if;
  if p_step_id = any (coalesce(v_linha.rewards_claimed, '{}'::text[])) then
    return jsonb_build_object('success', false, 'reason', 'already_claimed');
  end if;

  update public.onboarding_progress
     set rewards_claimed = array_append(coalesce(rewards_claimed, '{}'::text[]), p_step_id)
   where user_id = v_user;

  -- `economy_reward_source('onboard', ...)` confere que o passo esta marcado
  -- como resgatado: a linha acima e o fato. O valor vem de
  -- `onboarding_step_rewards()` no banco, nunca do chamador.
  select amount into v_xp from public.add_xp(v_user, 'onboard', p_step_id, 0);
  select coins into v_coins from public.add_coins(v_user, 'onboard', p_step_id);

  return jsonb_build_object(
    'success', true,
    'xp', coalesce(v_xp, 0),
    'coins', coalesce(v_coins, 0)
  );
end $$;

create or replace function public.skip_onboarding()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_linha public.onboarding_progress;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  perform public.ensure_onboarding_progress(v_user);

  update public.onboarding_progress
     set completed_at = coalesce(completed_at, now())
   where user_id = v_user
  returning * into v_linha;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $$;

-- ---------------------------------------------------------------------------
-- 6) EVENTOS SAZONAIS
-- ---------------------------------------------------------------------------
create or replace function public.advance_seasonal_challenge(p_challenge_id uuid, p_amount integer default 1)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_campanha public.seasonal_events;
  v_desafio public.seasonal_challenges;
  v_linha public.user_seasonal_progress;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if p_amount is null or p_amount <= 0 then
    return jsonb_build_object('success', false, 'reason', 'invalid_amount');
  end if;

  select * into v_desafio from public.seasonal_challenges sc where sc.id = p_challenge_id;
  if v_desafio.id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_challenge');
  end if;

  select * into v_campanha from public.seasonal_events e where e.id = v_desafio.event_id;
  if v_campanha.id is null
     or not coalesce(v_campanha.is_active, true)
     or v_campanha.starts_at > now()
     or v_campanha.ends_at < now() then
    return jsonb_build_object('success', false, 'reason', 'event_not_active');
  end if;

  select * into v_linha
    from public.user_seasonal_progress usp
   where usp.user_id = v_user and usp.challenge_id = p_challenge_id;

  if v_linha.id is null then
    insert into public.user_seasonal_progress (user_id, challenge_id, current_value, completed_at)
    values (
      v_user,
      p_challenge_id,
      least(v_desafio.target_value, p_amount),
      case when p_amount >= v_desafio.target_value then now() else null end
    )
    returning * into v_linha;
  elsif v_linha.completed_at is null then
    update public.user_seasonal_progress
       set current_value = least(v_desafio.target_value, coalesce(current_value, 0) + p_amount),
           completed_at = case
             when coalesce(current_value, 0) + p_amount >= v_desafio.target_value then now()
             else completed_at
           end
     where id = v_linha.id
    returning * into v_linha;
  end if;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $$;
-- ---------------------------------------------------------------------------
-- 7) Fecha a escrita direta nas 6 tabelas de fato: sobram SELECT e as RPCs.
-- ---------------------------------------------------------------------------
revoke insert, update, delete, truncate, references, trigger
  on public.module_progress,
     public.trail_enrollments,
     public.user_challenges,
     public.user_mission_progress,
     public.onboarding_progress,
     public.user_seasonal_progress
  from authenticated, anon;

grant select on
  public.module_progress,
  public.trail_enrollments,
  public.user_challenges,
  public.user_mission_progress,
  public.onboarding_progress,
  public.user_seasonal_progress
  to authenticated;

drop policy if exists "Users can insert own progress" on public.module_progress;
drop policy if exists "Users can update own progress" on public.module_progress;
drop policy if exists "Users can enroll themselves" on public.trail_enrollments;
drop policy if exists "Users can update own enrollments" on public.trail_enrollments;
drop policy if exists "Users can insert their own challenges" on public.user_challenges;
drop policy if exists "Users can update their own challenges" on public.user_challenges;
drop policy if exists "Users can insert own progress" on public.user_mission_progress;
drop policy if exists "Users can update own progress" on public.user_mission_progress;
drop policy if exists "Users can insert own onboarding" on public.onboarding_progress;
drop policy if exists "Users can update own onboarding" on public.onboarding_progress;
drop policy if exists "Users can insert own progress" on public.user_seasonal_progress;
drop policy if exists "Users can update own progress" on public.user_seasonal_progress;

notify pgrst, 'reload schema';