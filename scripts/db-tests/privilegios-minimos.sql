\set ON_ERROR_STOP on
set search_path = public;

do $t$
declare
  v_n bigint;
begin
  -- 1. Nenhuma tabela dá TRUNCATE/REFERENCES/TRIGGER a anon ou authenticated.
  select count(*) into v_n
  from information_schema.role_table_grants
  where table_schema = 'public'
    and grantee in ('anon', 'authenticated')
    and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER');
  if v_n <> 0 then
    raise exception 'FALHOU: % privilégio(s) TRUNCATE/REFERENCES/TRIGGER ainda concedidos a anon/authenticated', v_n;
  end if;

  -- 2. Nem para as tabelas que ainda serão criadas.
  select count(*) into v_n
  from pg_default_acl d
  join pg_namespace n on n.oid = d.defaclnamespace,
  aclexplode(d.defaclacl) a
  where n.nspname = 'public'
    and d.defaclobjtype = 'r'
    and pg_get_userbyid(a.grantee) in ('anon', 'authenticated')
    and a.privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER');
  if v_n <> 0 then
    raise exception 'FALHOU: % default privilege(s) ainda dão TRUNCATE/REFERENCES/TRIGGER a anon/authenticated', v_n;
  end if;

  -- 3. INSERT direto em scratch_cards do usuário não existe mais: é só RPC.
  if exists (select 1 from pg_policies where schemaname = 'public'
             and tablename = 'scratch_cards' and policyname = 'scratch_cards_user_insert') then
    raise exception 'FALHOU: policy scratch_cards_user_insert ainda existe';
  end if;
  if has_table_privilege('authenticated', 'public.scratch_cards', 'INSERT') then
    raise exception 'FALHOU: authenticated ainda tem INSERT em scratch_cards';
  end if;

  -- 4. Leitura e UPDATE contido (raspar pela RPC não depende de INSERT).
  if not has_table_privilege('authenticated', 'public.scratch_cards', 'SELECT') then
    raise exception 'FALHOU: authenticated perdeu SELECT em scratch_cards';
  end if;

  -- 5. service_role mantém privilégio total (painel/admin e DEFINER).
  if not has_table_privilege('service_role', 'public.scratch_cards', 'INSERT') then
    raise exception 'FALHOU: service_role perdeu INSERT em scratch_cards';
  end if;
end $t$;

do $t$
begin
  -- 6. Ao vivo: authenticated não trunca, não insere; o SELECT dele continua.
  set local role authenticated;
  begin
    truncate public.scratch_cards;
    raise exception 'FALHOU: authenticated conseguiu TRUNCATE em scratch_cards';
  exception when insufficient_privilege then
    null;
  end;
  begin
    insert into public.scratch_cards (user_id, source, dedupe_key)
    values ('11111111-1111-1111-1111-111111111111', 'manual', 'x');
    raise exception 'FALHOU: authenticated conseguiu INSERT em scratch_cards';
  exception when insufficient_privilege then
    null;
  end;
  reset role;
end $t$;

do $t$
declare
  v_n integer;
begin
  -- 7. Ao vivo: authenticated nao executa a tabela de premios nem o limite do
  -- lucky drop (quem sorteia e' open_lucky_drop, SECURITY DEFINER).
  set local role authenticated;
  begin
    perform count(*) from public.lucky_drop_rewards();
    raise exception 'FALHOU: authenticated executou lucky_drop_rewards()';
  exception when insufficient_privilege then
    null;
  end;
  begin
    perform public.lucky_drop_limite_diario();
    raise exception 'FALHOU: authenticated executou lucky_drop_limite_diario()';
  exception when insufficient_privilege then
    null;
  end;
  reset role;

  -- 8. E `open_lucky_drop` continua existindo e executavel por authenticated —
  -- a raspadinha nao pode ter sido desligada pelo endurecimento dos grants.
  select count(*) into v_n
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'open_lucky_drop'
     and has_function_privilege('authenticated', p.oid, 'EXECUTE');
  if v_n = 0 then
    raise exception 'FALHOU: authenticated perdeu EXECUTE em open_lucky_drop()';
  end if;
end $t$;

select '=== TODOS OS CASOS PASSARAM ===' as resultado;
