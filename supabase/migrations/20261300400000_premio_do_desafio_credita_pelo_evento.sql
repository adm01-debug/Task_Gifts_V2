-- ---------------------------------------------------------------------------
-- Premio do desafio semanal nunca saia (achado 2026-12-27)
-- ---------------------------------------------------------------------------
-- Sintoma medido em producao: 30 linhas em `user_challenges`, 0 com
-- `current > 0` e 0 com `completed_at`; e `economy_grants` sem nenhuma linha
-- de `kind = 'challenge'` (enquanto `weekly`, `achiev` e `trail` tem).
--
-- Causa raiz, em duas camadas que se anulavam:
--
--   1. `avancar_desafio_do_usuario` (20261289000000) chama
--      `add_xp(p_user, 'challenge', ...)` e `add_coins(p_user, 'challenge', ...)`.
--      As duas so creditam quando `auth.uid() = p_user_id`, exceto para
--      `kind in ('kudos', 'weekly')`. Como a funcao roda por TRIGGER, nao ha
--      sessao: `auth.uid()` e nulo e o `add_xp` levanta excecao
--      ("add_xp so credita na propria economia"). A excecao aborta o INSERT
--      de origem (ex.: conclusao de aula em `module_progress`).
--
--   2. Mesmo liberando a guarda do `add_xp`, `economy_reward_source` para
--      `kind = 'challenge'` exige `uc.user_id = auth.uid()` — tambem nulo sob
--      trigger. Sem fato previo, `economy_credit` revoga e nao paga.
--
-- Correcao: o fato do desafio passa a ser a propria linha de
-- `user_challenges` com `completed_at` preenchido e `user_id` igual ao dono da
-- linha (e nao mais `auth.uid()`), e `'challenge'` entra no grupo de eventos
-- que premiam a economia do proprio dono sem sessao, como `'weekly'`.
-- Nada disso abre porta para o cliente: `advance_challenge` e
-- `avancar_desafio_do_usuario` seguem restritos, e `advance_challenge`
-- continua exigindo `auth.uid()` = dono (quem chama pelo navegador so avanca o
-- proprio desafio).
-- ---------------------------------------------------------------------------

create or replace function public.economy_reward_source(p_kind text, p_source_id text)
returns table(event_kind text, owner_id uuid, xp_amount integer, coin_amount integer)
language plpgsql
stable security definer
set search_path to 'public'
as $function$
begin
  if p_kind = 'external_task' then
    return query
      select 'external_task'::text,
             coalesce(et.assignee_user_id, et.user_id),
             greatest(coalesce(et.xp_reward, 0), 0),
             greatest(coalesce(et.coin_reward, 0), 0)
        from public.external_tasks et
       where et.id::text = p_source_id
         and et.completed_at is not null
         and et.status in ('done', 'on_time', 'late')
         and coalesce(et.origem_tarefa, 'propria') <> 'propria'
         and et.tarefa_dono_id is not null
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
    -- O dono do credito e o dono da linha do desafio concluido. Antes exigia
    -- `uc.user_id = auth.uid()`, o que nunca vale quando o avanco vem de
    -- trigger (ex.: conclusao de aula); o premio entao nunca saia.
    return query
      select 'challenge'::text, uc.user_id,
             greatest(coalesce(uc.xp_reward, 0), 0),
             greatest(coalesce(uc.coin_reward, 0), 0)
        from public.user_challenges uc
       where uc.id::text = p_source_id
         and uc.completed_at is not null;
  elsif p_kind = 'duel' then
    return query
      select 'duel'::text, d.winner_id, d.xp_reward, d.coin_reward
        from public.direct_duels d
       where d.id::text = p_source_id
         and d.status = 'completed'
         and d.winner_id is not null;
  elsif p_kind = 'celebration' then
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
    return query
      select 'trail_finish'::text, te.user_id, lt.xp_reward, lt.coin_reward
        from public.trail_enrollments te
        join public.learning_trails lt on lt.id = te.trail_id
       where te.id::text = p_source_id
         and te.user_id = auth.uid()
         and te.completed_at is not null;
  ELSIF p_kind = 'mentoring_part' THEN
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
      using hint = 'use external_task, achiev, seasonal, quest, mission, challenge, celebration, checkin, kudos, duel, onboard, trail, trail_finish, mentoring ou mentoring_part';
  end if;
end $function$;

-- `challenge` passa a carimbar `completed_by` (quem concluiu) em
-- `user_challenges`, para que o premio de um desafio concluido por trigger
-- continue auditavel mesmo sem sessao.
alter table public.user_challenges
  add column if not exists completed_by uuid;

comment on column public.user_challenges.completed_by is
  'Quem fechou o desafio. Nulo quando o fechamento veio de trigger (conclusao de aula, checkin, kudos) sem sessao ativa.';

-- Guarda do add_xp/add_coins: o desafio concluido pertence ao proprio dono,
-- mesmo que o fechamento tenha vindo de trigger (o fato conferido continua
-- sendo `user_challenges.completed_at` em `economy_reward_source`).
create or replace function public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer default 0)
returns table(id uuid, xp integer, level integer, amount integer, already boolean)
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  IF auth.uid() IS DISTINCT FROM p_user_id
     AND p_kind NOT IN ('kudos', 'weekly', 'challenge') THEN
    RAISE EXCEPTION 'add_xp so credita na propria economia'
      USING HINT = 'use o evento de kudos para o remetente creditar terceiro';
  END IF;

  RETURN QUERY
    SELECT c.id, c.xp, c.level, c.amount, c.already
      FROM public.economy_credit(p_user_id, p_kind, p_source_id, 'xp',
                                 GREATEST(COALESCE(p_bonus, 0), 0)) c;
end;
$function$;

create or replace function public.add_coins(p_user_id uuid, p_kind text, p_source_id text)
returns table(id uuid, coins integer)
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  IF auth.uid() IS DISTINCT FROM p_user_id
     AND p_kind NOT IN ('kudos', 'weekly', 'challenge') THEN
    RAISE EXCEPTION 'add_coins so credita na propria economia';
  END IF;

  RETURN QUERY
    SELECT c.id, c.coins
      FROM public.economy_credit(p_user_id, p_kind, p_source_id, 'coins') c;
end;
$function$;

-- O avanco passa a gravar `completed_by` (nulo = fechado pelo servidor) e a
-- conferir o retorno do credito, para que uma falha de economia nao derrube o
-- INSERT de origem do usuario.
create or replace function public.avancar_desafio_do_usuario(p_user uuid, p_type text, p_increment integer default 1)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_linha public.user_challenges;
  v_xp integer := 0;
  v_coins integer := 0;
  v_antigo integer := 0;
  v_concluiu boolean := false;
begin
  if p_user is null or p_type is null or coalesce(p_increment, 0) <= 0 then
    return jsonb_build_object('success', false, 'reason', 'parametros_invalidos');
  end if;

  select * into v_linha
    from public.user_challenges uc
   where uc.user_id = p_user
     and uc.type = p_type
     and uc.is_active
     and uc.expires_at > now()
     and coalesce(uc.current, 0) < uc.target
   order by uc.created_at, uc.id
   limit 1;

  if v_linha.id is null then
    return jsonb_build_object('success', true, 'challenge', null, 'completed', false);
  end if;

  v_antigo := coalesce(v_linha.current, 0);

  update public.user_challenges
     set current = least(target, coalesce(current, 0) + p_increment),
         completed_at = case
           when coalesce(current, 0) + p_increment >= target and completed_at is null then now()
           else completed_at
         end,
         completed_by = case
           when coalesce(current, 0) + p_increment >= target and completed_at is null then auth.uid()
           else completed_by
         end,
         is_active = case
           when coalesce(current, 0) + p_increment >= target then false
           else is_active
         end
   where id = v_linha.id
  returning * into v_linha;

  v_concluiu := v_linha.completed_at is not null and v_antigo < v_linha.target;

  if v_concluiu then
    -- Credito idempotente (`economy_grants`). Se a economia falhar, o desafio
    -- continua concluido e o proximo evento tenta o credito de novo, em vez de
    -- abortar o INSERT do usuario.
    begin
      select amount into v_xp from public.add_xp(p_user, 'challenge', v_linha.id::text, 0);
      select coins into v_coins from public.add_coins(p_user, 'challenge', v_linha.id::text);
    exception when others then
      raise warning 'desafio %: premio nao creditado (%)', v_linha.id, sqlerrm;
      v_xp := 0;
      v_coins := 0;
    end;
  end if;

  return jsonb_build_object(
    'success', true,
    'challenge', to_jsonb(v_linha),
    'completed', v_linha.completed_at is not null,
    'xp', coalesce(v_xp, 0),
    'coins', coalesce(v_coins, 0)
  );
end;
$function$;

-- Reaplica as ACLs: os utilitarios continuam fora do alcance do navegador.
revoke execute on function public.avancar_desafio_do_usuario(uuid, text, integer) from public, anon, authenticated;
grant  execute on function public.avancar_desafio_do_usuario(uuid, text, integer) to service_role;
revoke execute on function public.advance_challenge(text, integer) from public, anon;
grant  execute on function public.advance_challenge(text, integer) to authenticated, service_role;
