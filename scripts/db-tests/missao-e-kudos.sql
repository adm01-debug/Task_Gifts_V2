\set ON_ERROR_STOP on
\pset pager off

-- Dois usuários e uma missão com recompensa.
insert into public.department_missions (id, xp_reward, coin_reward)
values ('11111111-1111-1111-1111-111111111111'::uuid, 50, 10);

\echo '=== 1) claim_mission_reward: missao NAO concluida deve falhar ==='
insert into public.user_mission_progress (id, user_id, mission_id, completed_at, claimed)
values ('22222222-2222-2222-2222-222222222222'::uuid,
        'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid,
        '11111111-1111-1111-1111-111111111111'::uuid, null, false);
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
do $$ begin
  perform public.claim_mission_reward('22222222-2222-2222-2222-222222222222'::uuid);
  raise exception 'FALHOU: resgatou missao sem completed_at';
exception when sqlstate '22023' then raise notice 'OK: recusou missao nao concluida';
end $$;

\echo '=== 2) claim_mission_reward: concluida resgata UMA vez ==='
update public.user_mission_progress set completed_at = now()
 where id = '22222222-2222-2222-2222-222222222222'::uuid;
select xp_reward, coin_reward from public.claim_mission_reward('22222222-2222-2222-2222-222222222222'::uuid);
do $$ begin
  perform public.claim_mission_reward('22222222-2222-2222-2222-222222222222'::uuid);
  raise exception 'FALHOU: resgatou a mesma missao duas vezes';
exception when sqlstate '22023' then raise notice 'OK: segundo resgate recusado';
end $$;
select claimed as deve_ser_true from public.user_mission_progress
 where id = '22222222-2222-2222-2222-222222222222'::uuid;

\echo '=== 3) claim_mission_reward: progresso de OUTRO usuario nao e resgatavel ==='
insert into public.user_mission_progress (id, user_id, mission_id, completed_at, claimed)
values ('33333333-3333-3333-3333-333333333333'::uuid,
        'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid,
        '11111111-1111-1111-1111-111111111111'::uuid, now(), false);
do $$ begin
  perform public.claim_mission_reward('33333333-3333-3333-3333-333333333333'::uuid);
  raise exception 'FALHOU: resgatou progresso de outro usuario';
exception when sqlstate '22023' then raise notice 'OK: recusou progresso alheio';
end $$;

\echo '=== 4) give_kudos: validacoes de entrada ==='
do $$ begin
  perform public.give_kudos('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, 'mensagem valida');
  raise exception 'FALHOU: aceitou kudos para si mesmo';
exception when sqlstate '22023' then raise notice 'OK: recusou kudos para si mesmo';
end $$;
do $$ begin
  perform public.give_kudos('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid, 'ab');
  raise exception 'FALHOU: aceitou mensagem com menos de 3 caracteres';
exception when sqlstate '22023' then raise notice 'OK: recusou mensagem curta';
end $$;
do $$ begin
  perform public.give_kudos('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid, repeat('x', 501));
  raise exception 'FALHOU: aceitou mensagem acima de 500 caracteres';
exception when sqlstate '22023' then raise notice 'OK: recusou mensagem longa';
end $$;

\echo '=== 5) give_kudos: limite semanal por par e 2 ==='
select kudos_id is not null as par_1_ok from public.give_kudos('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid, 'muito bom trabalho');
select enviados_hoje as deve_ser_2 from public.give_kudos('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid, 'de novo, parabens');
do $$ begin
  perform public.give_kudos('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid, 'terceiro para o mesmo');
  raise exception 'FALHOU: passou do limite semanal por par';
exception when sqlstate '22023' then raise notice 'OK: limite semanal por par barrou o terceiro';
end $$;

\echo '=== 6) give_kudos: limite diario do remetente e 5 ==='
-- Ja enviou 2. Mais 3 para pessoas diferentes fecham 5; o 6o deve falhar.
select enviados_hoje from public.give_kudos('cccccccc-cccc-cccc-cccc-cccccccccccc'::uuid, 'obrigado pela ajuda');
select enviados_hoje from public.give_kudos('dddddddd-dddd-dddd-dddd-dddddddddddd'::uuid, 'obrigado pela ajuda');
select enviados_hoje as deve_ser_5 from public.give_kudos('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::uuid, 'obrigado pela ajuda');
do $$ begin
  perform public.give_kudos('ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid, 'sexto do dia');
  raise exception 'FALHOU: passou do limite diario de 5';
exception when sqlstate '22023' then raise notice 'OK: limite diario barrou o sexto';
end $$;

\echo '=== 7) kudos de ONTEM nao contam no limite diario ==='
update public.kudos set created_at = now() - interval '2 days'
 where from_user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
select enviados_hoje as deve_ser_1 from public.give_kudos('ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid, 'hoje de novo');

\echo '=== 8) sem sessao: as duas funcoes recusam ==='
select set_config('request.jwt.claim.sub', '', false);
do $$ begin
  perform public.give_kudos('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid, 'sem sessao');
  raise exception 'FALHOU: give_kudos aceitou sem auth.uid()';
exception when sqlstate '28000' then raise notice 'OK: give_kudos exige sessao';
end $$;
do $$ begin
  perform public.claim_mission_reward('33333333-3333-3333-3333-333333333333'::uuid);
  raise exception 'FALHOU: claim_mission_reward aceitou sem auth.uid()';
exception when sqlstate '28000' then raise notice 'OK: claim_mission_reward exige sessao';
end $$;

\echo '=== TODOS OS CASOS PASSARAM ==='
