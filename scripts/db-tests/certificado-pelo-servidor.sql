-- Prova de 20261301400000_certificado_pelo_servidor.sql.
--   PGPORT=55611 scripts/db-tests/rodar.sh supabase/migrations/20261301400000_certificado_pelo_servidor.sql \
--     scripts/db-tests/certificado-pelo-servidor.sql esquema-certificado-servidor.sql
-- Controle (mesmo comando com /dev/null no lugar da migration): confirma o furo.
\set ON_ERROR_STOP on
\pset pager off

insert into public.user_roles values
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'manager'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'admin');
insert into public.learning_trails (id) values
  ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.trail_modules (id, trail_id) values
  ('a1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111'),
  ('a2222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111'),
  ('b1111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into public.certifications (id, name, validity_months, trail_id) values
  ('e1111111-1111-1111-1111-111111111111', 'NR-35', 12, '11111111-1111-1111-1111-111111111111'),
  ('e2222222-2222-2222-2222-222222222222', 'Manual', null, null);

select to_regprocedure('public.certificado_ao_concluir_trilha()') is not null as com_migration \gset

\if :com_migration

\echo '=== 1) colaborador NAO insere o proprio certificado ==='
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
do $$ begin
  insert into public.user_certifications (user_id, certification_id)
  values (auth.uid(), 'e1111111-1111-1111-1111-111111111111');
  raise exception 'FALHOU: colaborador inseriu o proprio certificado';
exception when insufficient_privilege then
  raise notice 'OK: RLS recusou o auto-certificado';
end $$;

\echo '=== 2) metade da trilha nao certifica ==='
reset role;
insert into public.trail_enrollments (user_id, trail_id)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select public.complete_trail_module('a1111111-1111-1111-1111-111111111111') is not null as ok;
select public.sync_trail_progress('11111111-1111-1111-1111-111111111111') ->> 'just_completed' as concluiu;
do $$ begin
  if exists (select 1 from public.user_certifications) then raise exception 'FALHOU: certificou com 50%%'; end if;
  raise notice 'OK: 50%% nao certifica';
end $$;

\echo '=== 3) trilha concluida: o banco emite, com validade, codigo, hash e aviso ==='
select public.complete_trail_module('a2222222-2222-2222-2222-222222222222') is not null as ok;
select public.sync_trail_progress('11111111-1111-1111-1111-111111111111') ->> 'just_completed' as concluiu;
reset role;
do $$ declare c public.user_certifications; v record; n integer; begin
  select * into c from public.user_certifications where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  if c.id is null then raise exception 'FALHOU: trilha concluida sem certificado'; end if;
  if c.verification_hash is null or c.certificate_code is null then raise exception 'FALHOU: sem codigo/hash'; end if;
  if c.expires_at::date <> (now() + interval '360 days')::date then raise exception 'FALHOU: validade %', c.expires_at; end if;
  select * into v from public.verify_certificate(c.certificate_code);
  if not v.is_valid then raise exception 'FALHOU: verify_certificate diz invalido'; end if;
  select count(*) into n from public.notifications
   where user_id = c.user_id and title = '🎓 Nova Certificação!' and message like '%"NR-35" válida até %';
  if n <> 1 then raise exception 'FALHOU: notificacoes = %', n; end if;
  raise notice 'OK: certificado emitido, verificavel e avisado';
end $$;

\echo '=== 4) novo write na matricula e reconclusao nao duplicam nem ressuscitam revogado ==='
update public.user_certifications set status = 'revoked';
update public.module_progress set completed_at = null where module_id = 'a2222222-2222-2222-2222-222222222222';
update public.trail_enrollments set progress_percent = 0;
update public.module_progress set completed_at = now() where module_id = 'a2222222-2222-2222-2222-222222222222';
update public.trail_enrollments set progress_percent = 0;
do $$ declare n integer; s text; begin
  select count(*), max(status) into n, s from public.user_certifications;
  if n <> 1 or s <> 'revoked' then raise exception 'FALHOU: n=% status=%', n, s; end if;
  raise notice 'OK: 1 certificado, segue revogado';
end $$;

\echo '=== 5) trilha sem certificado vinculado nao emite ==='
insert into public.trail_enrollments (user_id, trail_id)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222');
insert into public.module_progress (user_id, module_id, completed_at)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b1111111-1111-1111-1111-111111111111', now());
update public.trail_enrollments set progress_percent = 0 where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
do $$ begin
  if exists (select 1 from public.user_certifications where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') then
    raise exception 'FALHOU: certificado de outra trilha';
  end if;
  raise notice 'OK';
end $$;

\echo '=== 6) so o admin emite manualmente; gestor nao ganha permissao nova ==='
set role authenticated;
set request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
do $$ declare v_alvo uuid; begin
  foreach v_alvo in array array[auth.uid(), 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid] loop
    begin
      insert into public.user_certifications (user_id, certification_id, issued_by)
      values (v_alvo, 'e2222222-2222-2222-2222-222222222222', auth.uid());
      raise exception 'FALHOU: gestor emitiu para %', v_alvo;
    exception when insufficient_privilege then
      raise notice 'OK: gestor nao emite (%)', v_alvo;
    end;
  end loop;
end $$;
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
insert into public.user_certifications (user_id, certification_id, issued_by)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e2222222-2222-2222-2222-222222222222', auth.uid())
returning status as admin_emitiu;
reset role;

\else

\echo '=== CONTROLE (sem a migration) ==='
-- a) como em producao, o digest() fora do search_path derruba qualquer emissao.
do $$ begin
  insert into public.user_certifications (user_id, certification_id)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e2222222-2222-2222-2222-222222222222');
  raise exception 'CONTROLE FALHOU: o INSERT deveria quebrar no digest()';
exception when undefined_function then
  raise notice 'CONTROLE: emissao quebrada (%)', sqlerrm;
end $$;
-- b) consertado so o digest, o colaborador forja o proprio certificado.
alter function public.set_certificate_identity() set search_path to 'public', 'extensions';
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
insert into public.user_certifications (user_id, certification_id)
values (auth.uid(), 'e1111111-1111-1111-1111-111111111111');
reset role;
do $$ declare v boolean; begin
  select r.is_valid into v from public.user_certifications uc,
         lateral public.verify_certificate(uc.certificate_code) r;
  if v is not true then raise exception 'CONTROLE FALHOU: esperava o forjado valido'; end if;
  raise notice 'CONTROLE: furo confirmado, certificado forjado verificado como valido';
end $$;
-- c) concluir a trilha nao emite nada sozinho.
delete from public.user_certifications;
insert into public.trail_enrollments (user_id, trail_id)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');
insert into public.module_progress (user_id, module_id, completed_at) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1111111-1111-1111-1111-111111111111', now()),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a2222222-2222-2222-2222-222222222222', now());
update public.trail_enrollments set progress_percent = 0;
do $$ begin
  if exists (select 1 from public.user_certifications) then raise exception 'CONTROLE FALHOU'; end if;
  raise notice 'CONTROLE: sem a migration o banco nao emite';
end $$;

\endif

\echo '=== TODOS OS CASOS PASSARAM ==='
