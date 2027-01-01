-- Roteiro do Opus para a #1312 (registro de liberacoes de banco), em banco descartavel.
-- Cada item com chance alta do roteiro vira uma conferencia. O resultado esperado e
-- o do defeito provavel: se sair 'DEFEITO' a conferencia falha.
\set ON_ERROR_STOP off
create extension if not exists pgcrypto;

insert into auth.users(id, email) values ('00000000-0000-0000-0000-00000000a0d1','admin@teste') on conflict do nothing;
insert into public.profiles(id, email, display_name) values ('00000000-0000-0000-0000-00000000a0d1','admin@teste','Admin Teste') on conflict do nothing;
insert into public.user_roles(user_id, role) values ('00000000-0000-0000-0000-00000000a0d1','admin') on conflict do nothing;

-- 1. acesso: service_role executa registrar_liberacao_de_banco?
do $t$
declare
  v_id uuid;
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

-- 2. acesso: service_role consegue UPDATE/DELETE/TRUNCATE na trilha?
select
  has_table_privilege('service_role','public.liberacoes_de_banco','UPDATE') as upd,
  has_table_privilege('service_role','public.liberacoes_de_banco','DELETE') as del,
  has_table_privilege('service_role','public.liberacoes_de_banco','TRUNCATE') as trunc;
do $t$
begin
  begin
    insert into public.liberacoes_de_banco(pr_numero,commit_sha,motivo,evidencia,autor) values (9999,'078da852c','m','e','a');
    set local role service_role;
    update public.liberacoes_de_banco set autor='adulterado' where pr_numero=9999;
    delete from public.liberacoes_de_banco where pr_numero=9999;
    reset role;
    raise notice '2 DEFEITO: service_role alterou e apagou a linha';
  exception when others then
    reset role;
    raise notice '2 RESULTADO: UPDATE recusado (%)', sqlstate;
  end;
end
$t$;

-- 3. dado: segunda chamada para o mesmo PR + commit
begin;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000a0d1', true);
set local role authenticated;
select public.registrar_liberacao_de_banco(1312,'078da852c','motivo 1','prova errada') as primeira;
select public.registrar_liberacao_de_banco(1312,'078da852c','correcao','prova certa') as segunda;
reset role;
select motivo, evidencia from public.liberacoes_de_banco where pr_numero=1312 and commit_sha='078da852c';
rollback;

-- 4. dado: admin grava direto com autor e data falsos
begin;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000a0d1', true);
set local role authenticated;
insert into public.liberacoes_de_banco(pr_numero,commit_sha,motivo,evidencia,autor,autor_id,criado_em)
values (-1,'','','','Outra Pessoa',auth.uid(),'2020-01-01') returning pr_numero, autor, criado_em;
rollback;

-- 5. dado: ambiente e migrations_aplicadas saem fixos
begin;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000a0d1', true);
set local role authenticated;
select public.registrar_liberacao_de_banco(1312,'078da852c','liberacao em homologacao','CI ok');
reset role;
select ambiente, migrations_aplicadas from public.liberacoes_de_banco where pr_numero=1312 and commit_sha='078da852c';
rollback;

-- 7. SHA curto e completo do mesmo commit geram duas linhas?
begin;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000a0d1', true);
set local role authenticated;
select public.registrar_liberacao_de_banco(1312,'078da852','curto','e1');
select public.registrar_liberacao_de_banco(1312,'078da852c','completo','e2');
reset role;
select count(*) as linhas_mesmo_commit from public.liberacoes_de_banco where pr_numero=1312 and commit_sha in ('078da852','078da852c');
rollback;

-- 6. desfazer com gravacao em andamento: ver o teste duas-sessoes
--    (scripts/db-tests/liberacoes-de-banco-desfazer-simultaneo.sh).
--    Medido em 01/01: A segura INSERT sem commit, B roda o .down.sql e diz
--    'desfazer ok: liberacoes_de_banco vazia (0 linhas), tabela pode sair';
--    quando A confirma, o COMMIT da A devolve ERROR: relation
--    'public.liberacoes_de_banco' does not exist (linha perdida junto com a tabela).
