\set ON_ERROR_STOP on
set search_path = public;

-- Usuários e dados de apoio (como superusuário).
insert into public.profiles (id, display_name, xp, coins) values
  ('00000000-0000-0000-0000-00000000000a', 'A', 1000, 100),
  ('00000000-0000-0000-0000-00000000000b', 'B', 2000, 200);
insert into public.task_scores (id) values ('00000000-0000-0000-0000-0000000000f1');
insert into public.memory_decks (id) values ('00000000-0000-0000-0000-0000000000d1');
insert into public.memory_pairs (deck_id) select '00000000-0000-0000-0000-0000000000d1' from generate_series(1, 4);
insert into public.challenge_templates (type, title, target, xp_reward, coin_reward, difficulty) values
  ('quiz', 'f', 1, 75, 30, 'easy'), ('quiz', 'm', 1, 100, 50, 'medium'), ('quiz', 'd', 1, 150, 75, 'hard');
do $$
declare
  r record;
begin
  for r in select unnest(array['memory_sessions','bingo_cards','bingo_marks','auction_bids',
                               'prediction_stakes','card_set_claims','sequence_attempts','user_cards']) t
  loop
    execute format('insert into public.%I (user_id) values (%L), (%L)', r.t,
      '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
  end loop;
end $$;

-- 1. Grants e policies (introspecção).
do $t$
declare
  v_t text;
begin
  if has_function_privilege('authenticated', 'public.apply_task_penalty(uuid,uuid,text,integer,integer,text,uuid)', 'EXECUTE') then
    raise exception 'FALHOU: authenticated ainda executa apply_task_penalty';
  end if;
  if not has_function_privilege('service_role', 'public.apply_task_penalty(uuid,uuid,text,integer,integer,text,uuid)', 'EXECUTE') then
    raise exception 'FALHOU: service_role perdeu apply_task_penalty';
  end if;
  foreach v_t in array array['INSERT','UPDATE','DELETE'] loop
    if has_table_privilege('authenticated', 'public.profiles_public', v_t) then
      raise exception 'FALHOU: authenticated ainda tem % em profiles_public', v_t;
    end if;
  end loop;
  if not has_table_privilege('authenticated', 'public.profiles_public', 'SELECT') then
    raise exception 'FALHOU: leitura de profiles_public foi perdida';
  end if;
  foreach v_t in array array['memory_sessions','bingo_cards','bingo_marks','auction_bids',
                             'prediction_stakes','card_set_claims','sequence_attempts','user_cards'] loop
    if has_table_privilege('authenticated', 'public.' || v_t, 'INSERT')
       or has_table_privilege('authenticated', 'public.' || v_t, 'UPDATE')
       or has_table_privilege('authenticated', 'public.' || v_t, 'DELETE') then
      raise exception 'FALHOU: authenticated ainda escreve em %', v_t;
    end if;
    if exists (select 1 from pg_policies where schemaname = 'public' and tablename = v_t
                and cmd <> 'SELECT' and policyname like '%user%') then
      raise exception 'FALHOU: policy de escrita do usuário ainda existe em %', v_t;
    end if;
  end loop;
  if has_column_privilege('authenticated', 'public.memory_sessions', 'pairs_total', 'UPDATE') then
    raise exception 'FALHOU: UPDATE de coluna em memory_sessions.pairs_total sobrou';
  end if;
  if has_function_privilege('authenticated', 'public.reset_weekly_challenges()', 'EXECUTE')
     or has_function_privilege('anon', 'public.reset_weekly_challenges()', 'EXECUTE') then
    raise exception 'FALHOU: reset_weekly_challenges ainda exposta';
  end if;
  if has_function_privilege('authenticated', 'public.advance_challenge(text,integer)', 'EXECUTE')
     or has_function_privilege('anon', 'public.advance_challenge(text,integer)', 'EXECUTE') then
    raise exception 'FALHOU: advance_challenge ainda exposta';
  end if;
  if not has_function_privilege('authenticated', 'public.refresh_weekly_challenges()', 'EXECUTE') then
    raise exception 'FALHOU: refresh_weekly_challenges sumiu para authenticated';
  end if;
  if has_function_privilege('anon', 'public.refresh_weekly_challenges()', 'EXECUTE') then
    raise exception 'FALHOU: anon ainda executa refresh_weekly_challenges';
  end if;
  raise notice 'ok 1: grants e policies';
end $t$;

-- 2. Penalidade negativa é recusada pelo CHECK, mesmo pelo servidor.
do $t$
begin
  begin
    perform public.apply_task_penalty('00000000-0000-0000-0000-00000000000a',
      '00000000-0000-0000-0000-0000000000f1', 'late', -5000, -5000);
    raise exception 'FALHOU: penalidade negativa aceita';
  exception when check_violation then
    null;
  end;
  if (select coins from public.profiles where id = '00000000-0000-0000-0000-00000000000a') <> 100 then
    raise exception 'FALHOU: saldo mudou com penalidade negativa';
  end if;
  raise notice 'ok 2: penalidade negativa recusada';
end $t$;

-- 3. Como usuário A: leitura própria, escrita negada.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';

do $t$
declare
  v_t text;
  v_n int;
begin
  begin
    update public.profiles_public set coins = 999999 where id = '00000000-0000-0000-0000-00000000000b';
    raise exception 'FALHOU: UPDATE em profiles_public passou';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.apply_task_penalty('00000000-0000-0000-0000-00000000000b',
      '00000000-0000-0000-0000-0000000000f1', 'late', 999999, 999999);
    raise exception 'FALHOU: authenticated executou apply_task_penalty';
  exception when insufficient_privilege then null;
  end;
  foreach v_t in array array['memory_sessions','bingo_cards','bingo_marks','auction_bids',
                             'prediction_stakes','card_set_claims','sequence_attempts','user_cards'] loop
    execute format('select count(*) from public.%I', v_t) into v_n;
    if v_n <> 1 then
      raise exception 'FALHOU: % devolveu % linhas (esperado só a própria)', v_t, v_n;
    end if;
    begin
      execute format('delete from public.%I', v_t);
      raise exception 'FALHOU: DELETE em % passou', v_t;
    exception when insufficient_privilege then null;
    end;
    begin
      execute format('insert into public.%I (user_id) values (auth.uid())', v_t);
      raise exception 'FALHOU: INSERT em % passou', v_t;
    exception when insufficient_privilege then null;
    end;
  end loop;
  raise notice 'ok 3: leitura própria, escrita direta negada';
end $t$;

-- 4. Duelos.
do $t$
declare
  v_d public.direct_duels;
begin
  begin
    insert into public.direct_duels (challenger_id, opponent_id)
    values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a');
    raise exception 'FALHOU: duelo contra si mesmo aceito';
  exception when invalid_parameter_value then null;
  end;
  begin
    insert into public.direct_duels (challenger_id, opponent_id, duration_hours)
    values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 0);
    raise exception 'FALHOU: duração 0 aceita';
  exception when invalid_parameter_value then null;
  end;

  insert into public.direct_duels (id, challenger_id, opponent_id, challenger_xp_start, opponent_xp_start,
                                   xp_reward, coin_reward, winner_id, status, ends_at)
  values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a',
          '00000000-0000-0000-0000-00000000000b', -1000000, 1000000, 999999, 999999,
          '00000000-0000-0000-0000-00000000000a', 'completed', now() - interval '1 day')
  returning * into v_d;
  if v_d.xp_reward <> 150 or v_d.coin_reward <> 75 or v_d.status <> 'pending' or v_d.winner_id is not null
     or v_d.challenger_xp_start <> 1000 or v_d.opponent_xp_start <> 2000 or v_d.ends_at is not null then
    raise exception 'FALHOU: INSERT de duelo manteve valor do cliente: %', row_to_json(v_d);
  end if;

  -- Desafiante não aceita o próprio duelo.
  begin
    update public.direct_duels set status = 'active' where id = '00000000-0000-0000-0000-0000000000c1';
    raise exception 'FALHOU: desafiante aceitou o próprio duelo';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok 4a: criação de duelo contida';
end $t$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $t$
declare
  v_d public.direct_duels;
begin
  update public.direct_duels
     set status = 'active', challenger_xp_start = -5, opponent_xp_start = 99999,
         starts_at = now() - interval '2 days', ends_at = now() - interval '1 day'
   where id = '00000000-0000-0000-0000-0000000000c1'
  returning * into v_d;
  if v_d.status <> 'active' or v_d.challenger_xp_start <> 1000 or v_d.opponent_xp_start <> 2000
     or v_d.ends_at < now() + interval '23 hours' then
    raise exception 'FALHOU: aceite manteve valor do cliente: %', row_to_json(v_d);
  end if;

  update public.direct_duels
     set xp_reward = 999999, coin_reward = 999999, winner_id = '00000000-0000-0000-0000-00000000000b',
         ends_at = now() - interval '1 day', opponent_xp_start = 0, opponent_xp_gained = 50
   where id = '00000000-0000-0000-0000-0000000000c1'
  returning * into v_d;
  if v_d.xp_reward <> 150 or v_d.coin_reward <> 75 or v_d.winner_id is not null
     or v_d.ends_at < now() + interval '23 hours' or v_d.opponent_xp_start <> 2000 then
    raise exception 'FALHOU: UPDATE de duelo ativo manteve valor do cliente: %', row_to_json(v_d);
  end if;

  begin
    update public.direct_duels set status = 'completed' where id = '00000000-0000-0000-0000-0000000000c1';
    raise exception 'FALHOU: cliente encerrou o duelo';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.direct_duels where id = '00000000-0000-0000-0000-0000000000c1';
    raise exception 'FALHOU: cliente apagou o duelo';
  exception when insufficient_privilege then null;
  end;

  -- O servidor (SECURITY DEFINER) continua encerrando.
  perform public.teste_encerra_duelo('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000b');
  select * into v_d from public.direct_duels where id = '00000000-0000-0000-0000-0000000000c1';
  if v_d.status <> 'completed' or v_d.winner_id <> '00000000-0000-0000-0000-00000000000b' then
    raise exception 'FALHOU: servidor não encerrou o duelo: %', row_to_json(v_d);
  end if;
  raise notice 'ok 4b: aceite, travas e encerramento pelo servidor';
end $t$;

-- Recusa e desfazer continuam com o cliente.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $t$
declare
  v_id uuid;
  v_s text;
begin
  insert into public.direct_duels (challenger_id, opponent_id)
  values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')
  returning id into v_id;
  update public.direct_duels set status = 'cancelled' where id = v_id returning status into v_s;
  if v_s <> 'cancelled' then raise exception 'FALHOU: cancelar'; end if;
  update public.direct_duels set status = 'pending' where id = v_id returning status into v_s;
  if v_s <> 'pending' then raise exception 'FALHOU: desfazer cancelamento'; end if;
  raise notice 'ok 4c: cancelar e desfazer';
end $t$;

-- 5. Memória: 3 partidas premiadas por dia.
do $t$
declare
  v_r jsonb;
  v_s uuid;
  i int;
  v_coins_antes int;
begin
  select coins into v_coins_antes from public.profiles_public where id = auth.uid();
  for i in 1..4 loop
    v_r := public.start_memory_session('00000000-0000-0000-0000-0000000000d1');
    v_s := (v_r->>'session_id')::uuid;
    v_r := public.finish_memory_session(v_s, 8, 4);
    if i <= 3 and ((v_r->>'coins_awarded')::int <> 100 or (v_r->>'daily_limit_reached')::boolean) then
      raise exception 'FALHOU: partida % deveria pagar 100: %', i, v_r;
    end if;
    if i = 4 and ((v_r->>'coins_awarded')::int <> 0 or not (v_r->>'daily_limit_reached')::boolean) then
      raise exception 'FALHOU: 4a partida pagou: %', v_r;
    end if;
  end loop;
  if (select coins from public.profiles_public where id = auth.uid()) <> v_coins_antes + 300 then
    raise exception 'FALHOU: saldo final da memória errado';
  end if;
  raise notice 'ok 5: memória com limite diário';
end $t$;

-- 6. Raspadinha.
reset role;
insert into public.module_progress (user_id, module_id, completed_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', now()),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000e1', now()),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e2', now()),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e3', null);
-- Carta antiga de A no módulo e2 (chave sem usuário, formato anterior).
insert into public.scratch_cards (user_id, source, source_ref, dedupe_key) values
  ('00000000-0000-0000-0000-00000000000a', 'training', '00000000-0000-0000-0000-0000000000e2',
   'grant:training:00000000-0000-0000-0000-0000000000e2');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $t$
declare
  v_r jsonb;
begin
  begin
    perform public.grant_scratch_card('task', 'qualquer');
    raise exception 'FALHOU: origem task aceita do cliente';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.grant_scratch_card('training', 'nao-e-uuid');
    raise exception 'FALHOU: referência inválida aceita';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.grant_scratch_card('training', '00000000-0000-0000-0000-0000000000e3');
    raise exception 'FALHOU: módulo não concluído concedeu carta';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.grant_scratch_card('training', '00000000-0000-0000-0000-0000000000e9');
    raise exception 'FALHOU: módulo inexistente concedeu carta';
  exception when insufficient_privilege then null;
  end;
  v_r := public.grant_scratch_card('training', '00000000-0000-0000-0000-0000000000e1');
  if (v_r->>'replayed')::boolean then raise exception 'FALHOU: primeira carta veio como replay'; end if;
  v_r := public.grant_scratch_card('training', '00000000-0000-0000-0000-0000000000e1');
  if not (v_r->>'replayed')::boolean then raise exception 'FALHOU: segunda carta do mesmo módulo'; end if;
  v_r := public.grant_scratch_card('training', '00000000-0000-0000-0000-0000000000e2');
  if not (v_r->>'replayed')::boolean then raise exception 'FALHOU: chave antiga ignorada'; end if;
  raise notice 'ok 6a: raspadinha só por módulo concluído, sem repetição';
end $t$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $t$
declare
  v_r jsonb;
begin
  v_r := public.grant_scratch_card('training', '00000000-0000-0000-0000-0000000000e1');
  if (v_r->>'replayed')::boolean then raise exception 'FALHOU: B bloqueado pela carta de A'; end if;
  raise notice 'ok 6b: chave de dedupe por usuário';
end $t$;

-- 7. Desafios: um sorteio por semana.
do $t$
declare
  v_r jsonb;
begin
  v_r := public.refresh_weekly_challenges();
  if (v_r->>'created')::int <> 3 then raise exception 'FALHOU: sorteio inicial: %', v_r; end if;
  begin
    perform public.reset_weekly_challenges();
    raise exception 'FALHOU: reset executado pelo cliente';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.advance_challenge('quiz', 1000);
    raise exception 'FALHOU: advance executado pelo cliente';
  exception when insufficient_privilege then null;
  end;
end $t$;

reset role;
update public.user_challenges set is_active = false, completed_at = now()
 where user_id = '00000000-0000-0000-0000-00000000000b';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $t$
declare
  v_r jsonb;
begin
  v_r := public.refresh_weekly_challenges();
  if (v_r->>'created')::int <> 0 or v_r->>'reason' <> 'already_drawn_this_week' then
    raise exception 'FALHOU: novo sorteio na mesma semana: %', v_r;
  end if;
  if (select count(*) from public.user_challenges where user_id = auth.uid()) <> 3 then
    raise exception 'FALHOU: desafios extras criados';
  end if;
  raise notice 'ok 7: desafios com um sorteio por semana';
end $t$;

reset role;
\echo === TODOS OS CASOS PASSARAM ===
