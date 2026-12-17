\set ON_ERROR_STOP on
-- 1) A guarda existe e bloqueia credito em terceiro sem sessao do dono.
do $$
declare dono uuid := '11111111-1111-1111-1111-111111111111';
        outro uuid := '22222222-2222-2222-2222-222222222222';
        barrado boolean := false;
begin
  insert into public.economy_reward_source_teste values ('mission', 'm1', dono, 10, 10);

  perform set_config('request.jwt.claim.sub', outro::text, true);
  begin
    perform public.add_coins(dono, 'mission', 'm1');
  exception when others then
    barrado := position('propria economia' in sqlerrm) > 0;
  end;
  if not barrado then
    raise exception 'add_coins creditou em terceiro (outro -> dono)';
  end if;
end $$;

-- 2) O caminho barrado nao creditou nada.
do $$ begin
  if exists (select 1 from public.test_credits where user_id = '11111111-1111-1111-1111-111111111111') then
    raise exception 'a conta do dono foi creditada pelo caminho barrado';
  end if;
end $$;

-- 3) Quem credita na propria economia continua funcionando.
do $$
declare dono uuid := '11111111-1111-1111-1111-111111111111';
begin
  insert into public.economy_reward_source_teste values ('checkin', 'c1', dono, 0, 25);
  perform set_config('request.jwt.claim.sub', dono::text, true);
  perform public.add_coins(dono, 'checkin', 'c1');
  if not exists (select 1 from public.test_credits
                  where kind = 'checkin' and source_id = 'c1' and amount = 25) then
    raise exception 'add_coins parou de creditar na propria economia';
  end if;
end $$;

-- 4) Sem sessao (cron, edge function, trigger) continua podendo creditar.
do $$
declare dono uuid := '11111111-1111-1111-1111-111111111111';
begin
  insert into public.economy_reward_source_teste values ('weekly', 'w1', dono, 0, 40);
  perform set_config('request.jwt.claim.sub', '', true);
  perform public.add_coins(dono, 'weekly', 'w1');
  if not exists (select 1 from public.test_credits
                  where kind = 'weekly' and source_id = 'w1' and amount = 40) then
    raise exception 'add_coins sem sessao deixou de pagar evento do servidor';
  end if;
end $$;

-- 5) `kudos` continua creditando terceiro (o remetente paga o destinatario).
do $$
declare quem_manda uuid := '33333333-3333-3333-3333-333333333333';
        quem_recebe uuid := '44444444-4444-4444-4444-444444444444';
begin
  insert into public.economy_reward_source_teste values ('kudos', 'k1', quem_recebe, 0, 5);
  perform set_config('request.jwt.claim.sub', quem_manda::text, true);
  perform public.add_coins(quem_recebe, 'kudos', 'k1');
  if not exists (select 1 from public.test_credits
                  where kind = 'kudos' and source_id = 'k1' and amount = 5) then
    raise exception 'add_coins parou de pagar kudos para terceiro';
  end if;
end $$;

select 'add_coins: guarda ok' as resultado;