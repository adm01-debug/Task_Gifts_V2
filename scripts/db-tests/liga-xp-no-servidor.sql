-- Prova de 20261242000000_liga_xp_semanal_no_servidor.sql.
-- O ponto central: valor enviado pelo cliente NAO entra no weekly_xp.
\set ON_ERROR_STOP on

insert into public.user_roles (user_id, role) values
  ('11111111-1111-1111-1111-111111111111', 'user'),
  ('22222222-2222-2222-2222-222222222222', 'user'),
  ('33333333-3333-3333-3333-333333333333', 'admin');

insert into public.user_leagues (user_id, league_id, week_start, weekly_xp)
select u::uuid, l.id, date_trunc('week', current_date)::date, 0
  from (values ('11111111-1111-1111-1111-111111111111'),
               ('22222222-2222-2222-2222-222222222222')) as t(u)
  cross join (select id from public.leagues where tier = 1) l;

-- --- 1. Valor do cliente e' ignorado: 500000 vira 0 --------------------------
do $$
declare v_xp integer; v_wk date;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  select weekly_xp, week_start into v_xp, v_wk
    from public.add_league_weekly_xp('11111111-1111-1111-1111-111111111111', 500000);
  if v_xp <> 0 then
    raise exception 'FALHOU: cliente forjou % de weekly_xp (esperado 0)', v_xp;
  end if;
  if v_wk <> date_trunc('week', (now() at time zone 'America/Sao_Paulo')::date)::date then
    raise exception 'FALHOU: week_start % nao e a semana corrente', v_wk;
  end if;
  raise notice 'OK 1: p_xp=500000 do cliente ignorado, weekly_xp=0';
end $$;

-- --- 2. Soma real da semana: creditos de XP no servidor -----------------------
insert into public.economy_grants (user_id, kind, source_id, credit, amount, created_at) values
  ('11111111-1111-1111-1111-111111111111', 'achiev', 'quiz_master', 'xp', 100, now() - interval '1 hour'),
  ('11111111-1111-1111-1111-111111111111', 'trail',  'mod_1',       'xp',  50, now() - interval '2 hour'),
  -- moedas e XP de outra semana NAO entram
  ('11111111-1111-1111-1111-111111111111', 'achiev', 'level_10',    'coins', 900, now() - interval '1 hour'),
  ('11111111-1111-1111-1111-111111111111', 'achiev', 'antigo',      'xp',   7777, now() - interval '30 day');

do $$
declare v_xp integer;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  select weekly_xp into v_xp
    from public.add_league_weekly_xp('11111111-1111-1111-1111-111111111111', 999999);
  if v_xp <> 150 then
    raise exception 'FALHOU: weekly_xp=% (esperado 150 = 100+50)', v_xp;
  end if;
  raise notice 'OK 2: weekly_xp=150 vem so dos creditos de XP da semana';
end $$;

-- --- 3. Idempotente: recalcular nao soma ------------------------------------
do $$
declare v_xp integer; i integer;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  for i in 1..3 loop
    select weekly_xp into v_xp
      from public.add_league_weekly_xp('11111111-1111-1111-1111-111111111111', 40);
  end loop;
  if v_xp <> 150 then
    raise exception 'FALHOU: recalculo somou (weekly_xp=%)', v_xp;
  end if;
  raise notice 'OK 3: 3 chamadas -> continua 150';
end $$;

-- --- 4. Dono de linhas de outra semana: week_start avanca e zera --------------
update public.user_leagues
   set week_start = (date_trunc('week', current_date)::date - 21),
       weekly_xp  = 4321
 where user_id = '22222222-2222-2222-2222-222222222222';

do $$
declare v_xp integer; v_wk date;
begin
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  select weekly_xp, week_start into v_xp, v_wk
    from public.add_league_weekly_xp('22222222-2222-2222-2222-222222222222', 2000);
  if v_xp <> 0 or v_wk <> date_trunc('week', (now() at time zone 'America/Sao_Paulo')::date)::date then
    raise exception 'FALHOU: semana antiga nao resetou (xp=%, wk=%)', v_xp, v_wk;
  end if;
  raise notice 'OK 4: semana antiga -> weekly_xp=0 e week_start na semana corrente';
end $$;

-- --- 5. p_user_id de outro usuario: recusa ----------------------------------
do $$
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  begin
    perform public.add_league_weekly_xp('22222222-2222-2222-2222-222222222222', 50);
    raise exception 'FALHOU: deveria recusar credito para outro usuario';
  exception when others then
    if sqlerrm not like '%so o proprio usuario ou admin%' then raise; end if;
  end;
  raise notice 'OK 5: nao-admin nao credita para outro usuario';
end $$;

-- --- 6. Sem autenticacao: recusa --------------------------------------------
do $$
begin
  perform set_config('request.jwt.claim.sub', '', true);
  begin
    perform public.add_league_weekly_xp('11111111-1111-1111-1111-111111111111', 50);
    raise exception 'FALHOU: deveria recusar sem sessao';
  exception when others then
    if sqlerrm not like '%sessao expirada%' then raise; end if;
  end;
  raise notice 'OK 6: sem sessao recusa';
end $$;

-- --- 7. Admin pode recalcular outro usuario ---------------------------------
insert into public.economy_grants (user_id, kind, source_id, credit, amount, created_at)
values ('22222222-2222-2222-2222-222222222222', 'trail', 'mod_2', 'xp', 75, now());

do $$
declare v_xp integer;
begin
  perform set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
  select weekly_xp into v_xp
    from public.add_league_weekly_xp('22222222-2222-2222-2222-222222222222', 0);
  if v_xp <> 75 then
    raise exception 'FALHOU: admin nao recalculou (weekly_xp=%)', v_xp;
  end if;
  raise notice 'OK 7: admin recalcula outro usuario (75)';
end $$;

-- --- 8. p_user_id NULL usa auth.uid() --------------------------------------
do $$
declare v_xp integer;
begin
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  select weekly_xp into v_xp from public.add_league_weekly_xp();
  if v_xp <> 75 then
    raise exception 'FALHOU: sem p_user_id deveria usar auth.uid() (weekly_xp=%)', v_xp;
  end if;
  raise notice 'OK 8: p_user_id NULL usa auth.uid()';
end $$;

-- --- 9. Usuario sem vinculo de liga: 0 linhas (o cliente inicializa) --------
do $$
declare v_n integer;
begin
  perform set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
  select count(*) into v_n from public.add_league_weekly_xp('33333333-3333-3333-3333-333333333333', 10);
  if v_n <> 0 then
    raise exception 'FALHOU: sem vinculo deveria devolver 0 linhas (veio %)', v_n;
  end if;
  raise notice 'OK 9: sem vinculo -> 0 linhas';
end $$;

select '=== TODOS OS CASOS PASSARAM ===' as resultado;
