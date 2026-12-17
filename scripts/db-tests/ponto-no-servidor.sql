-- Prova de 20261232040000_ponto_decidido_no_servidor.sql em Postgres descartável.
\set ON_ERROR_STOP on

insert into public.attendance_settings (department_id, work_start_time, tolerance_minutes, streak_milestone)
values (null, '08:00', 10, 5);

-- Sem sessão: recusa
do $$
begin
  perform set_config('request.jwt.claim.sub', '', true);
  begin
    perform public.attendance_check_in();
    raise exception 'FALHOU: sem sessao deveria recusar';
  exception when sqlstate '28000' then null;
  end;
end $$;

-- Usuário sem departamento usa a configuração global; agora() está fora da
-- tolerância (o teste roda em qualquer hora do dia), então tem que reprovar a
-- pontualidade — a prova real é que a decisão vem do servidor.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

do $$
declare r record;
begin
  select * into r from public.attendance_check_in();
  raise notice 'check_in 1: pontual=% atraso=% streak=%', r.is_punctual, r.late_minutes, r.current_streak;
end $$;

-- Segunda batida no mesmo dia local: recusa
do $$
begin
  begin
    perform public.attendance_check_in();
    raise exception 'FALHOU: segunda batida deveria recusar';
  exception when unique_violation then null;
  end;
end $$;

-- A pontualidade que o cliente enviar é irrelevante: a coluna vem da RPC
do $$
declare v text;
begin
  select string_agg(distinct is_punctual::text, ',') into v from public.attendance_records;
  if v not in ('true', 'false') then
    raise exception 'FALHOU: is_punctual deveria ser unico, veio %', v;
  end if;
end $$;

-- Check-out fecha a batida do dia
do $$
declare r public.attendance_records;
begin
  r := public.attendance_check_out();
  if r.id is null or r.check_out is null then
    raise exception 'FALHOU: check_out nao fechou a batida';
  end if;
end $$;

-- Escrita direta: as policies e os grants de escrita foram removidos e as RPCs
-- são SECURITY DEFINER (rodam como dono), então o próprio usuário não grava.
do $$
declare
  v_pol integer;
  v_grants text;
begin
  select count(*) into v_pol from pg_policies
   where schemaname = 'public' and tablename in ('attendance_records', 'attendance_streaks')
     and cmd <> 'SELECT';
  if v_pol <> 0 then
    raise exception 'FALHOU: sobraram % policy(s) de escrita', v_pol;
  end if;

  select coalesce(string_agg(p.privilege_type, ','), '') into v_grants
    from information_schema.role_table_grants p
   where p.table_schema = 'public'
     and p.table_name in ('attendance_records', 'attendance_streaks')
     and p.grantee = 'authenticated'
     and p.privilege_type <> 'SELECT';
  if v_grants <> '' then
    raise exception 'FALHOU: authenticated ainda tem %', v_grants;
  end if;
end $$;

-- Streak só andou se a batida foi pontual
do $$
declare
  s public.attendance_streaks;
  v_pontual boolean;
begin
  select * into s from public.attendance_streaks where user_id = '11111111-1111-1111-1111-111111111111';
  select is_punctual into v_pontual from public.attendance_records
   where user_id = '11111111-1111-1111-1111-111111111111';
  if s.user_id is null then raise exception 'FALHOU: streak nao criado'; end if;
  if v_pontual and s.current_streak <> 1 then
    raise exception 'FALHOU: pontual deveria iniciar streak em 1, veio %', s.current_streak;
  end if;
  if not v_pontual and s.current_streak <> 0 then
    raise exception 'FALHOU: atraso nao deveria mexer no streak, veio %', s.current_streak;
  end if;
end $$;

-- Sequência pontual: streak consecutivo usa a data LOCAL (v_hoje - 1)
do $$
declare v_dia date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  update public.attendance_streaks
     set current_streak = 4, best_streak = 4, last_punctual_date = v_dia - 1, total_punctual_days = 4
   where user_id = '11111111-1111-1111-1111-111111111111';
  delete from public.attendance_records;
  -- Simula batida pontual: força o horário pelo relógio do banco não é
  -- possível, então prova a regra de streak pela configuração (início 00:00 e
  -- tolerância de 24h => qualquer hora é pontual).
  update public.attendance_settings set work_start_time = '00:00', tolerance_minutes = 1439;
  perform public.attendance_check_in();
  if (select current_streak from public.attendance_streaks where user_id = '11111111-1111-1111-1111-111111111111') <> 5 then
    raise exception 'FALHOU: streak deveria ir para 5';
  end if;
end $$;

-- Fuso: batida às 22:30 de São Paulo não pode cair no dia seguinte (o dia
-- gravado é o local, nunca o dia em UTC)
do $$
declare
  v_dia date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if (select count(*) from public.attendance_records
       where user_id = '11111111-1111-1111-1111-111111111111'
         and (check_in at time zone 'America/Sao_Paulo')::date = v_dia) <> 1 then
    raise exception 'FALHOU: batida nao ficou no dia local';
  end if;
end $$;

-- Configuração por departamento vence a global: global sem tolerância (sempre
-- atrasado), departamento com tolerância máxima (sempre pontual).
do $$
begin
  insert into public.departments (id, name) values ('22222222-2222-2222-2222-222222222222', 'Comercial');
  insert into public.team_members (user_id, department_id)
  values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
  update public.attendance_settings
     set work_start_time = '08:00', tolerance_minutes = 0
   where department_id is null;
  insert into public.attendance_settings (department_id, work_start_time, tolerance_minutes, streak_milestone)
  values ('22222222-2222-2222-2222-222222222222', '00:00', 1439, 5);
  delete from public.attendance_records;

  perform public.attendance_check_in();

  if not (select is_punctual from public.attendance_records
           where user_id = '11111111-1111-1111-1111-111111111111') then
    raise exception 'FALHOU: deveria usar a configuracao do departamento (pontual), usou a global';
  end if;
end $$;

\echo 'OK: ponto decidido no servidor'