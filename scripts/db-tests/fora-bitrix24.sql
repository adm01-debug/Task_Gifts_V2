\set ON_ERROR_STOP on
-- RB-190 / migration 20261300700000: o Bitrix24 saiu, o Task Gifts ficou.

-- 1) A tarefa interna que ja existia continua la', intacta.
do $$ begin
  if (select count(*) from public.task_scores where title = 'Relatorio semanal' and xp_earned = 50 and source = 'internal') <> 1 then
    raise exception 'tarefa interna existente se perdeu na limpeza do Bitrix24';
  end if;
end $$;

-- 2) As colunas do Bitrix24 sumiram de task_scores; o resto continua.
do $$
declare v_cols text[];
begin
  select array_agg(column_name::text) into v_cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'task_scores'
     and column_name in ('bitrix_task_id', 'bitrix_metadata');
  if v_cols is not null then
    raise exception 'task_scores ainda tem coluna do Bitrix24: %', v_cols;
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'task_scores' and column_name = 'source') then
    raise exception 'task_scores perdeu a coluna source';
  end if;
  if position('RB-190' in coalesce(col_description('public.task_scores'::regclass, (select attnum from pg_attribute where attrelid = 'public.task_scores'::regclass and attname = 'source')), '')) = 0 then
    raise exception 'task_scores.source ficou sem o comment do RB-190';
  end if;
end $$;

-- 3) As tres tabelas bitrix24_* e o que pendia delas nao existem mais.
do $$ begin
  if to_regclass('public.bitrix24_tokens') is not null
     or to_regclass('public.bitrix24_sync_mappings') is not null
     or to_regclass('public.bitrix24_webhook_logs') is not null then
    raise exception 'tabela bitrix24_* ainda existe';
  end if;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename ilike 'bitrix24%') then
    raise exception 'sobrou policy em tabela bitrix24_*';
  end if;
end $$;

-- 4) cleanup_old_security_logs nao cita mais o Bitrix24 e continua limpando o resto.
do $$
declare v_res jsonb; v_ret text;
begin
  v_ret := pg_get_functiondef('public.cleanup_old_security_logs(integer)'::regprocedure);
  if position('bitrix' in lower(v_ret)) > 0 then
    raise exception 'cleanup_old_security_logs ainda cita bitrix';
  end if;
  v_res := public.cleanup_old_security_logs(30);
  if v_res ? 'bitrix24_webhook_logs_deleted' then
    raise exception 'retorno ainda traz bitrix24_webhook_logs_deleted: %', v_res;
  end if;
  if (v_res ->> 'rate_limit_logs_deleted')::int <> 1
     or (v_res ->> 'login_attempts_deleted')::int <> 1
     or (v_res ->> 'session_logs_deleted')::int <> 1
     or (v_res ->> 'expired_blocks_deleted')::int <> 1 then
    raise exception 'limpeza deixou de remover o que removia: %', v_res;
  end if;
  if (select count(*) from public.rate_limit_logs) <> 1 then
    raise exception 'limpeza removeu linha recente de rate_limit_logs';
  end if;
end $$;

select 'fora-bitrix24: kit promo-tarefas assume, limpeza preservada' as resultado;