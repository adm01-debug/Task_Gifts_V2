-- Esquema minimo para o fechamento das funcoes antigas do kit `promo-tarefas`.
-- As duas funcoes sao recriadas aqui com o corpo atual de producao apenas para
-- que o REVOKE/COMMENT da migration tenham o que resolver.
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role service_role; exception when duplicate_object then null; end $$;

create table public.profiles (id uuid primary key, xp integer default 0, coins integer default 0);

create or replace function public.complete_external_task(
  p_external_system text, p_external_id text, p_status text, p_metadata jsonb default '{}'::jsonb)
returns jsonb language plpgsql as $$ begin return '{}'::jsonb; end $$;

create or replace function public.process_external_task(p_external_task_id uuid)
returns jsonb language plpgsql as $$ begin return '{}'::jsonb; end $$;

grant execute on function public.complete_external_task(text, text, text, jsonb) to service_role;
grant execute on function public.process_external_task(uuid) to service_role;