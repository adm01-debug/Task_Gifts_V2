-- Conferencia do conserto da #1312 (migration 20261306000000): cada item do
-- roteiro do Opus que deu REAL deve agora sair RESULTADO (e nao DEFEITO).
-- Banco descartavel: psql -f esquema-liberacoes-de-banco.sql, depois
-- 20261302100000, depois 20261306000000, depois este arquivo.
\set ON_ERROR_STOP off
create extension if not exists pgcrypto;

insert into auth.users(id, email) values ('00000000-0000-0000-0000-00000000a0d1','admin@teste') on conflict do nothing;
insert into public.profiles(id, email, display_name) values ('00000000-0000-0000-0000-00000000a0d1','admin@teste','Admin Teste') on conflict do nothing;
insert into public.user_roles(user_id, role) values ('00000000-0000-0000-0000-00000000a0d1','admin') on conflict do nothing;
insert into supabase_migrations.schema_migrations(version, name)
values ('20261306000000','liberacao_de_banco_alcancavel_e_imutavel') on conflict do nothing;

-- 1. service_role (chave de servico, sem sub) registra e recebe o id.
do $t$
declare v_id uuid;
begin
  begin
    set local role service_role;
    perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
    perform set_config('request.jwt.claim.sub', '', true);
    v_id := public.registrar_liberacao_de_banco(1312,'078da852c','teste','CI ok');
    reset role;
    raise notice '1 RESULTADO: devolveu id=%', v_id is not null;
  exception when others then
    reset role;
    raise notice '1 DEFEITO: % (%)', sqlerrm, sqlstate;
  end;
end
$t$;

-- 2. service_role nao tem UPDATE/DELETE/TRUNCATE; a trilha e so INSERT.
select
  has_table_privilege('service_role','public.liberacoes_de_banco','UPDATE') as upd,
  has_table_privilege('service_role','public.liberacoes_de_banco','DELETE') as del,
  has_table_privilege('service_role','public.liberacoes_de_banco','TRUNCATE') as trunc,
  has_table_privilege('service_role','public.liberacoes_de_banco','INSERT') as ins;
do $t$
begin
  begin
    set local role service_role;
    update public.liberacoes_de_banco set autor='adulterado' where pr_numero=1312;
    reset role;
    raise notice '2 DEFEITO: service_role alterou a linha';
  exception when others then
    reset role;
    raise notice '2 RESULTADO: UPDATE recusado (%)', sqlstate;
  end;
  begin
    delete from public.liberacoes_de_banco where pr_numero=1312;
    raise notice '2 DEFEITO: postgres apagou a linha';
  exception when others then
    raise notice '2 RESULTADO: DELETE recusado (%)', sqlstate;
  end;
  begin
    truncate public.liberacoes_de_banco;
    raise notice '2 DEFEITO: postgres truncou a linha';
  exception when others then
    raise notice '2 RESULTADO: TRUNCATE recusado (%)', sqlstate;
  end;
end
$t$;

-- 3. segunda chamada do mesmo PR + commit devolve o mesmo id, sem duplicar.
begin;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000a0d1', true);
set local role authenticated;
select public.registrar_liberacao_de_banco(1312,'078da852c','motivo 1','prova errada') as primeira \gset
select public.registrar_liberacao_de_banco(1312,'078da852c','correcao','prova certa') as segunda \gset
reset role;
select (:'primeira'::uuid = :'segunda'::uuid) as mesma_linha,
       (select count(*) from public.liberacoes_de_banco where pr_numero=1312) as linhas;
select motivo, evidencia from public.liberacoes_de_banco where pr_numero=1312;
rollback;

-- 4. admin nao grava direto: autor e data falsos nao entram (so a funcao grava).
begin;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000a0d1', true);
set local role authenticated;
savepoint s4;
insert into public.liberacoes_de_banco(pr_numero,commit_sha,motivo,evidencia,autor,autor_id,criado_em)
values (-1,'','','','Outra Pessoa',auth.uid(),'2020-01-01');
rollback to savepoint s4;
reset role;
rollback;

-- 5. ambiente informado no terceiro parametro e migrations do catalogo.
begin;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000a0d1', true);
set local role authenticated;
select public.registrar_liberacao_de_banco(1313,'d181fcc9','liberacao em homologacao','CI ok','homologacao') as homolog;
reset role;
select ambiente, migrations_aplicadas from public.liberacoes_de_banco where pr_numero=1313;
rollback;

-- 7. SHA curto e completo do mesmo commit geram uma unica linha.
begin;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000a0d1', true);
set local role authenticated;
select public.registrar_liberacao_de_banco(1314,'078da852','curto','e1') as a \gset
select public.registrar_liberacao_de_banco(1314,'078da852c','completo','e2') as b \gset
reset role;
select (:'a'::uuid = :'b'::uuid) as mesma_linha,
       (select count(*) from public.liberacoes_de_banco where pr_numero=1314) as linhas;
rollback;

-- 6. desfazer com gravacao em andamento: ver liberacoes-de-banco-desfazer-simultaneo.sh.
