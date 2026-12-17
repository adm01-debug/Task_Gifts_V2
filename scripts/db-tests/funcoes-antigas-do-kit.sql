\set ON_ERROR_STOP on
-- As duas funcoes antigas do kit existem, mas ninguem executa.
do $$ begin
  if has_function_privilege('anon', 'public.complete_external_task(text,text,text,jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.complete_external_task(text,text,text,jsonb)', 'execute')
     or has_function_privilege('service_role', 'public.complete_external_task(text,text,text,jsonb)', 'execute') then
    raise exception 'complete_external_task continua executavel';
  end if;
  if has_function_privilege('anon', 'public.process_external_task(uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.process_external_task(uuid)', 'execute')
     or has_function_privilege('service_role', 'public.process_external_task(uuid)', 'execute') then
    raise exception 'process_external_task continua executavel';
  end if;
end $$;

-- A definicao continua no banco (nada foi apagado) e explica por que nao se usa.
do $$ begin
  if position('Codigo morto' in coalesce(obj_description('public.complete_external_task(text,text,text,jsonb)'::regprocedure, 'pg_proc'), '')) = 0 then
    raise exception 'complete_external_task ficou sem comment';
  end if;
  if position('Codigo morto' in coalesce(obj_description('public.process_external_task(uuid)'::regprocedure, 'pg_proc'), '')) = 0 then
    raise exception 'process_external_task ficou sem comment';
  end if;
end $$;

select 'kit: funcoes antigas fechadas' as resultado;