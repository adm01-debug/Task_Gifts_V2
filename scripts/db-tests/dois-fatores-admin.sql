-- scripts/db-tests/rodar.sh supabase/migrations/20261301200000_dois_fatores_nas_acoes_de_admin.sql \
--   scripts/db-tests/dois-fatores-admin.sql esquema-dois-fatores-admin.sql
\set ON_ERROR_STOP on

-- a1 = admin sem 2FA, a2 = admin com 2FA, g2 = gestor de equipe com 2FA,
-- e1 = colaborador sem 2FA, e2 = colaborador com 2FA.
insert into user_roles values
  ('00000000-0000-0000-0000-0000000000a1', 'admin'),
  ('00000000-0000-0000-0000-0000000000a2', 'admin'),
  ('00000000-0000-0000-0000-000000000092', 'manager');
insert into user_two_factor values
  ('00000000-0000-0000-0000-0000000000a2', true),
  ('00000000-0000-0000-0000-000000000092', true),
  ('00000000-0000-0000-0000-0000000000e2', true);
insert into team_members values
  ('00000000-0000-0000-0000-000000000092', '00000000-0000-0000-0000-0000000000d1', true),
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1', false);
insert into org_members values ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000f1', 'admin');
insert into profiles (id) select ('00000000-0000-0000-0000-0000000000' || s)::uuid from unnest(array['a1','a2','92','e1','e2']) s;
insert into password_reset_requests (user_id) values ('00000000-0000-0000-0000-0000000000e1');
insert into shop_promotions (title) values ('antiga');

create function public.entrar(p_quem text, p_sessao text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-0000-0000-0000000000' || p_quem, 'session_id', p_sessao)::text, false),
    set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || p_quem, false);
  select null::void;
$$;
create function public.verificar(p_quem text, p_sessao text, p_vale interval default '12 hours') returns void
language sql security definer as $$
  insert into two_factor_sessions (user_id, session_id, expires_at)
  values (('00000000-0000-0000-0000-0000000000' || p_quem)::uuid, p_sessao, now() + p_vale)
  on conflict (user_id, session_id) do update set expires_at = excluded.expires_at;
$$;
create function public.deve_recusar(p_sql text, p_caso text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when insufficient_privilege then
    raise notice 'OK (recusado): %', p_caso;
    return;
  end;
  raise exception 'FALHOU: % passou sem a verificação', p_caso;
end $$;
create function public.confere(p_ok boolean, p_caso text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FALHOU: %', p_caso; end if;
  raise notice 'OK: %', p_caso;
end $$;

set role authenticated;

-- 1. Quem não ativou o 2FA segue igual.
select entrar('a1', 's-a1');
select rbac_set_role_permissions(gen_random_uuid(), array[gen_random_uuid()]);
insert into shop_promotions (title) values ('do admin sem 2fa');
insert into goal_templates (title) values ('do admin sem 2fa');
select confere(has_role(auth.uid(), 'admin'), 'admin sem 2FA continua admin');

-- 2. Admin com 2FA e sessão que só passou pela senha.
select entrar('a2', 's-a2');
select confere(not has_role(auth.uid(), 'admin'), 'papel admin não vale sem o código');
select confere(not is_org_admin(auth.uid(), '00000000-0000-0000-0000-0000000000f1'), 'admin de organização não vale sem o código');
select deve_recusar($q$select rbac_set_role_permissions(gen_random_uuid(), array[gen_random_uuid()])$q$, 'RPC de permissões de papel');
select deve_recusar($q$insert into role_permissions values (gen_random_uuid(), gen_random_uuid())$q$, 'INSERT direto em role_permissions');
select deve_recusar($q$insert into shop_promotions (title) values ('x')$q$, 'INSERT de promoção');
select deve_recusar($q$insert into goal_templates (title) values ('x')$q$, 'INSERT em goal_templates (policy lê user_roles direto)');
select deve_recusar($q$insert into geo_allowed_countries (country_code) values ('BR')$q$, 'INSERT em geo_allowed_countries');
select deve_recusar($q$update goal_templates set title = 'y'$q$, 'UPDATE em goal_templates');
with mudou as (update shop_promotions set title = 'invadida' returning 1)
select confere((select count(*) from mudou) = 0, 'UPDATE de promoção não alcança nenhuma linha');
select confere((select count(*) from password_reset_requests) = 0, 'pedidos de reset de senha ficam invisíveis');
-- Consultar o papel de OUTRA pessoa não muda.
select confere(has_role('00000000-0000-0000-0000-0000000000a1', 'admin'), 'papel de outra pessoa continua consultável');

-- 3. Mesma conta com a sessão verificada.
select verificar('a2', 's-a2');
select confere(has_role(auth.uid(), 'admin'), 'com o código o papel volta');
select rbac_set_role_permissions(gen_random_uuid(), array[gen_random_uuid()]);
insert into shop_promotions (title) values ('com 2fa');
insert into goal_templates (title) values ('com 2fa');
insert into geo_allowed_countries (country_code) values ('BR');
select confere((select count(*) from password_reset_requests) = 1, 'com o código o admin vê os pedidos de reset');
-- Outra sessão da mesma conta continua barrada; a expirada também.
select entrar('a2', 'outra-sessao');
select confere(not has_role(auth.uid(), 'admin'), 'outra sessão da mesma conta segue barrada');
select verificar('a2', 'outra-sessao', '-1 minute');
select confere(not has_role(auth.uid(), 'admin'), 'liberação expirada não vale');

-- 4. Gestor de equipe: o reset de senha não passa por has_role.
select entrar('92', 's-92');
select confere(not pode_revisar_reset_senha('00000000-0000-0000-0000-0000000000e1'), 'gestor sem o código não revisa reset');
select deve_recusar($q$insert into nine_box_evaluations (user_id, evaluator_id) values ('00000000-0000-0000-0000-0000000000e1', auth.uid())$q$, 'gestor sem o código não avalia a equipe (não passa por has_role)');
select verificar('92', 's-92');
select confere(pode_revisar_reset_senha('00000000-0000-0000-0000-0000000000e1'), 'gestor com o código revisa reset');
insert into nine_box_evaluations (user_id, evaluator_id) values ('00000000-0000-0000-0000-0000000000e1', auth.uid());

-- 5. Cron e service_role (sem usuário) não são afetados.
select set_config('request.jwt.claims', '', false), set_config('request.jwt.claim.sub', '', false);
reset role;
select confere(has_role('00000000-0000-0000-0000-0000000000a2', 'admin'), 'sem usuário na conexão nada muda');
set role authenticated;

-- 6. O XP do kudo chega ao destinatário, com ou sem 2FA nele.
reset role;
insert into profiles (id) values ('00000000-0000-0000-0000-0000000000e3');
set role authenticated;
select entrar('e1', 's-e1');
select confere(xp_creditado = 25, 'destinatário com 2FA recebe o XP do kudo')
  from give_kudos('00000000-0000-0000-0000-0000000000e2', 'bom trabalho');
select confere(xp_creditado = 25, 'destinatário sem 2FA recebe o XP do kudo')
  from give_kudos('00000000-0000-0000-0000-0000000000e3', 'mandou bem');
reset role;
select confere((select xp from profiles where id = '00000000-0000-0000-0000-0000000000e2') = 25, 'XP gravado no perfil do destinatário');
set role authenticated;

-- 7. Remetente com 2FA e sem o código não gera economia; com o código, sim.
select entrar('e2', 's-e2');
select deve_recusar($q$select * from give_kudos('00000000-0000-0000-0000-0000000000e1', 'valeu demais')$q$, 'kudo de remetente sem o código');
reset role;
select confere((select count(*) from kudos where from_user_id = '00000000-0000-0000-0000-0000000000e2') = 0, 'kudo recusado não fica gravado');
set role authenticated;
select verificar('e2', 's-e2');
select confere(xp_creditado = 25, 'remetente com o código envia e o destinatário recebe')
  from give_kudos('00000000-0000-0000-0000-0000000000e1', 'valeu demais');

\echo '=== TODOS OS CASOS PASSARAM ==='
