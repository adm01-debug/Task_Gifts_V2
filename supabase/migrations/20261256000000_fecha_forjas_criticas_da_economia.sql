-- Fecha as forjas críticas da economia que ainda dependiam do navegador.
--
-- Cada bloco tira do cliente um caminho de escrita que gerava XP/moedas sem
-- fato no servidor. Nenhuma tela escreve nessas tabelas (só leem), então o
-- front não muda. Campanhas ficam na PR da campanha/mentoria (20261255000000).
--
-- Idempotente: pode rodar de novo sem efeito colateral.

-- 1. Penalidade de tarefa: só o servidor aplica, e nunca com valor negativo.
revoke execute on function public.apply_task_penalty(uuid, uuid, text, integer, integer, text, uuid)
  from public, anon, authenticated;
grant execute on function public.apply_task_penalty(uuid, uuid, text, integer, integer, text, uuid)
  to service_role;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.task_penalties'::regclass
       and conname = 'task_penalties_valores_nao_negativos'
  ) then
    alter table public.task_penalties
      add constraint task_penalties_valores_nao_negativos
      check (coalesce(xp_deducted, 0) >= 0 and coalesce(coins_deducted, 0) >= 0) not valid;
  end if;
end $$;
alter table public.task_penalties validate constraint task_penalties_valores_nao_negativos;

-- 2. profiles_public é vitrine de leitura: sem INSERT/UPDATE/DELETE pela view.
revoke insert, update, delete on public.profiles_public from public, anon, authenticated;

-- 3. Tabelas de jogo: o usuário só lê as próprias linhas; quem escreve são as
--    RPCs SECURITY DEFINER (start/finish da memória, bingo, lances, apostas,
--    álbum, sequência, pacotes de cartas).
do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('memory_sessions',   'memory_sessions_user_own'),
      ('bingo_cards',       'bingo_cards_user_own'),
      ('bingo_marks',       'bingo_marks_user_own'),
      ('auction_bids',      'auction_bids_user_own'),
      ('prediction_stakes', 'prediction_stakes_user_own'),
      ('card_set_claims',   'card_set_claims_user_own'),
      ('sequence_attempts', 'sequence_attempts_user_own'),
      ('user_cards',        'user_cards_user_all')
    ) as v(tabela, politica)
  loop
    execute format('drop policy if exists %I on public.%I', r.politica, r.tabela);
    execute format('drop policy if exists %I on public.%I', r.tabela || '_user_select', r.tabela);
    execute format(
      'create policy %I on public.%I for select to authenticated using (user_id = auth.uid())',
      r.tabela || '_user_select', r.tabela);
    execute format('revoke insert, update, delete on public.%I from public, anon, authenticated', r.tabela);
  end loop;
end $$;

-- 4. Duelos: o navegador cria, aceita, recusa e cancela, mas prêmio, vencedor,
--    XP inicial e janela do duelo são do servidor. O gatilho roda como quem
--    executa o comando: pelo app é `authenticated`; dentro de `settle_duel`
--    (SECURITY DEFINER) é o dono da função e passa direto.
create or replace function public.direct_duels_guarda_cliente()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  v_uid uuid := auth.uid();
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.challenger_id is distinct from v_uid then
      raise exception 'so o proprio usuario desafia' using errcode = '42501';
    end if;
    if new.opponent_id is null or new.opponent_id = new.challenger_id then
      raise exception 'oponente invalido' using errcode = '22023';
    end if;
    if new.duration_hours is null or new.duration_hours not between 1 and 168 then
      raise exception 'duracao do duelo fora de 1 a 168 horas' using errcode = '22023';
    end if;
    -- Mesmos valores dos defaults da tabela: o prêmio não vem do cliente.
    new.status := 'pending';
    new.winner_id := null;
    new.xp_reward := 150;
    new.coin_reward := 75;
    new.challenger_xp_gained := 0;
    new.opponent_xp_gained := 0;
    new.starts_at := null;
    new.ends_at := null;
    select coalesce(pp.xp, 0) into new.challenger_xp_start
      from public.profiles_public pp where pp.id = new.challenger_id;
    select coalesce(pp.xp, 0) into new.opponent_xp_start
      from public.profiles_public pp where pp.id = new.opponent_id;
    new.challenger_xp_start := coalesce(new.challenger_xp_start, 0);
    new.opponent_xp_start := coalesce(new.opponent_xp_start, 0);
    return new;
  end if;

  -- UPDATE: participantes, prêmio, vencedor e duração não mudam pelo app.
  new.id := old.id;
  new.challenger_id := old.challenger_id;
  new.opponent_id := old.opponent_id;
  new.xp_reward := old.xp_reward;
  new.coin_reward := old.coin_reward;
  new.winner_id := old.winner_id;
  new.duration_hours := old.duration_hours;
  new.created_at := old.created_at;

  if new.status is distinct from old.status then
    if old.status = 'pending' and new.status = 'active' then
      if v_uid is distinct from old.opponent_id then
        raise exception 'so o oponente aceita o duelo' using errcode = '42501';
      end if;
      new.starts_at := now();
      new.ends_at := now() + make_interval(hours => old.duration_hours);
      select coalesce(pp.xp, 0) into new.challenger_xp_start
        from public.profiles_public pp where pp.id = old.challenger_id;
      select coalesce(pp.xp, 0) into new.opponent_xp_start
        from public.profiles_public pp where pp.id = old.opponent_id;
      new.challenger_xp_start := coalesce(new.challenger_xp_start, 0);
      new.opponent_xp_start := coalesce(new.opponent_xp_start, 0);
      new.challenger_xp_gained := 0;
      new.opponent_xp_gained := 0;
      return new;
    elsif old.status = 'pending' and new.status in ('declined', 'cancelled') then
      null;
    elsif old.status in ('declined', 'cancelled') and new.status = 'pending' then
      null;
    else
      raise exception 'mudanca de status % -> % so pelo servidor', old.status, new.status
        using errcode = '42501';
    end if;
  end if;

  new.challenger_xp_start := old.challenger_xp_start;
  new.opponent_xp_start := old.opponent_xp_start;
  new.starts_at := old.starts_at;
  new.ends_at := old.ends_at;
  return new;
end $$;

revoke all on function public.direct_duels_guarda_cliente() from public, anon, authenticated;

drop trigger if exists direct_duels_guarda_cliente on public.direct_duels;
create trigger direct_duels_guarda_cliente
  before insert or update on public.direct_duels
  for each row execute function public.direct_duels_guarda_cliente();

revoke delete on public.direct_duels from public, anon, authenticated;

-- 5. Jogo da memória: no máximo 3 partidas premiadas por dia (mesmo limite do
--    jogo de sequência). As demais terminam normalmente, sem crédito.
create or replace function public.finish_memory_session(p_session_id uuid, p_moves integer, p_matched_pairs integer)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
DECLARE
  v_user UUID := auth.uid();
  v_session public.memory_sessions%ROWTYPE;
  v_duration_ms INTEGER;
  v_perfect BOOLEAN;
  v_base_coins INTEGER := 30;
  v_perfect_bonus INTEGER := 50;
  v_coins INTEGER := 0;
  v_xp INTEGER := 0;
  v_daily_limit CONSTANT INTEGER := 3;
  v_rewarded_today INTEGER := 0;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('memory_finish:' || v_user::text));

  SELECT * INTO v_session FROM public.memory_sessions
   WHERE id = p_session_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'reason', 'not_found'); END IF;
  IF v_session.status = 'finished' THEN RETURN jsonb_build_object('success', false, 'reason', 'already_finished'); END IF;

  v_duration_ms := GREATEST(0, (EXTRACT(EPOCH FROM (now() - v_session.created_at)) * 1000)::int);
  v_perfect := (p_matched_pairs = v_session.pairs_total);

  SELECT count(*) INTO v_rewarded_today
    FROM public.memory_sessions ms
   WHERE ms.user_id = v_user
     AND ms.status = 'finished'
     AND (ms.finished_at AT TIME ZONE 'utc')::date = (now() AT TIME ZONE 'utc')::date
     AND (ms.coins_awarded > 0 OR ms.xp_awarded > 0);

  IF p_matched_pairs >= 1 AND v_rewarded_today < v_daily_limit THEN
    v_coins := v_base_coins + (LEAST(p_matched_pairs, v_session.pairs_total) * 5);
    IF v_perfect AND p_moves <= v_session.pairs_total * 2 THEN
      v_coins := v_coins + v_perfect_bonus;
    END IF;
    v_xp := v_coins;
  END IF;

  UPDATE public.memory_sessions
     SET status = 'finished',
         moves = GREATEST(0, p_moves),
         matched_pairs = GREATEST(0, LEAST(p_matched_pairs, pairs_total)),
         duration_ms = v_duration_ms,
         coins_awarded = v_coins,
         xp_awarded = v_xp,
         finished_at = now()
   WHERE id = p_session_id;

  IF v_coins > 0 OR v_xp > 0 THEN
    UPDATE public.profiles
       SET coins = coins + v_coins,
           xp = xp + v_xp,
           level = GREATEST(level, floor((xp + v_xp) / 1000) + 1)
     WHERE id = v_user;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'duration_ms', v_duration_ms,
    'coins_awarded', v_coins,
    'xp_awarded', v_xp,
    'perfect', v_perfect,
    'daily_limit_reached', v_rewarded_today >= v_daily_limit
  );
END;
$function$;

-- 6. Raspadinha: pelo app só sai por módulo de trilha que o servidor registrou
--    como concluído pelo próprio usuário. A chave de dedupe passa a levar o
--    usuário (antes um usuário podia ocupar a chave do outro); a chave antiga
--    continua valendo para quem já ganhou a carta daquele módulo.
create or replace function public.grant_scratch_card(p_source text, p_source_ref text default null::text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
DECLARE
  v_user UUID := auth.uid();
  v_modulo UUID;
  v_key TEXT;
  v_key_antiga TEXT;
  v_id UUID;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  IF p_source NOT IN ('task','training','quest','campaign','manual') THEN RAISE EXCEPTION 'origem inválida'; END IF;
  IF p_source <> 'training' THEN
    RAISE EXCEPTION 'raspadinha desta origem só é concedida pelo servidor' USING ERRCODE = '42501';
  END IF;

  BEGIN
    v_modulo := NULLIF(btrim(p_source_ref), '')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'referência de origem inválida' USING ERRCODE = '22023';
  END;

  IF v_modulo IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.module_progress mp
     WHERE mp.user_id = v_user AND mp.module_id = v_modulo AND mp.completed_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'módulo não concluído' USING ERRCODE = '42501';
  END IF;

  v_key := 'grant:' || v_user::text || ':training:' || v_modulo::text;
  v_key_antiga := 'grant:training:' || v_modulo::text;

  PERFORM pg_advisory_xact_lock(hashtext('scratch_card:' || v_user::text));
  SELECT id INTO v_id FROM public.scratch_cards
   WHERE user_id = v_user AND dedupe_key IN (v_key, v_key_antiga)
   LIMIT 1;
  IF FOUND THEN RETURN jsonb_build_object('success', true, 'replayed', true, 'card_id', v_id); END IF;

  INSERT INTO public.scratch_cards (user_id, source, source_ref, dedupe_key)
  VALUES (v_user, 'training', v_modulo::text, v_key)
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('success', true, 'replayed', false, 'card_id', v_id);
END;
$function$;

-- 7. Desafios semanais: avanço e reset saem do navegador (nenhuma tela chama
--    os dois) e o sorteio vale uma vez por semana, mesmo se os desafios forem
--    concluídos ou desativados no meio dela.
revoke execute on function public.reset_weekly_challenges() from public, anon, authenticated;
revoke execute on function public.advance_challenge(text, integer) from public, anon, authenticated;
revoke execute on function public.refresh_weekly_challenges() from public, anon;
grant execute on function public.reset_weekly_challenges() to service_role;
grant execute on function public.advance_challenge(text, integer) to service_role;
grant execute on function public.refresh_weekly_challenges() to authenticated, service_role;

create or replace function public.refresh_weekly_challenges()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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

  if exists (
    select 1 from public.user_challenges uc
     where uc.user_id = v_user and uc.created_at >= v_inicio
  ) then
    return jsonb_build_object('success', true, 'created', 0, 'reason', 'already_drawn_this_week');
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
end $function$;
