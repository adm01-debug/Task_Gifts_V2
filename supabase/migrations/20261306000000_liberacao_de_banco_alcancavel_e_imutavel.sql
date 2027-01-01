-- E1312: conserta os defeitos provados no roteiro do Opus (01/01/2027, banco
-- descartavel) na trilha de liberacoes de banco.
--
-- 1) service_role chamava registrar_liberacao_de_banco e recebia 'nao autenticado':
--    a chave de servico nao traz sub. O backend passa a registrar (autor nulo), e
--    a linha diz que veio do servico.
-- 2) Em tabela nova de public o Supabase da ALL ao service_role: a trilha podia
--    ser alterada, apagada e truncada. Agora so resta SELECT e INSERT, com gatilho
--    que recusa UPDATE/DELETE/TRUNCATE ate para postgres.
-- 3) A repeticao do mesmo PR + commit devolvia NULL em silencio. Agora a funcao
--    devolve o id da linha existente (idempotente: a trilha e imutavel e nao se
--    sobrescreve; se o texto mudou, fica o aviso e o que vale e a primeira prova).
-- 4) INSERT direto do admin com autor/data falsos foi fechado: authenticated e
--    service_role so leem; quem grava e a funcao (security definer).
-- 5) ambiente e migrations_aplicadas podem ser informados na chamada de 6 args.
--
-- A assinatura de 4 argumentos continua valendo para o app (so os 4 primeiros).

alter table public.liberacoes_de_banco
  add column if not exists origem text not null default 'migracao';

alter table public.liberacoes_de_banco
  drop constraint if exists liberacoes_de_banco_origem_valida;
alter table public.liberacoes_de_banco
  add constraint liberacoes_de_banco_origem_valida
  check (origem in ('admin', 'service_role', 'migracao'));

alter table public.liberacoes_de_banco
  drop constraint if exists liberacoes_de_banco_pr_numero_positivo,
  drop constraint if exists liberacoes_de_banco_campos_obrigatorios;
alter table public.liberacoes_de_banco
  add constraint liberacoes_de_banco_pr_numero_positivo check (pr_numero > 0),
  add constraint liberacoes_de_banco_campos_obrigatorios check (
    length(btrim(commit_sha)) >= 7 and length(btrim(motivo)) > 0
    and length(btrim(evidencia)) > 0 and length(btrim(autor)) > 0);

-- Nem admin nem service_role inserem direto (a linha podia vir com autor/data
-- falsos): a unica porta de escrita e registrar_liberacao_de_banco.
revoke all on table public.liberacoes_de_banco from public, anon, authenticated, service_role;
grant select on table public.liberacoes_de_banco to authenticated, service_role;

drop policy if exists liberacoes_de_banco_admin_registra on public.liberacoes_de_banco;

alter table public.liberacoes_de_banco enable row level security;

create or replace function public.liberacoes_de_banco_so_insere() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  raise exception 'trilha permanente: % nao e permitido em liberacoes_de_banco', tg_op
    using errcode = '42501';
end;
$$;
revoke all on function public.liberacoes_de_banco_so_insere() from public, anon, authenticated, service_role;

drop trigger if exists liberacoes_de_banco_so_insere on public.liberacoes_de_banco;
create trigger liberacoes_de_banco_so_insere
  before update or delete or truncate on public.liberacoes_de_banco
  for each statement execute function public.liberacoes_de_banco_so_insere();

-- Uma unica funcao (sem sobrecarga: com defaults a de 4 e a de 6 viram ambiguas
-- para literais sem cast!). O app continua chamando com 4 argumentos.
drop function if exists public.registrar_liberacao_de_banco(integer, text, text, text);
create or replace function public.registrar_liberacao_de_banco(
  p_pr_numero integer,
  p_commit_sha text,
  p_motivo text,
  p_evidencia text,
  p_ambiente text default 'producao',
  p_migrations_aplicadas text[] default null
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_id uuid;
  v_autor text;
  v_uid uuid := auth.uid();
  v_role text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
                          nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '');
  v_servico boolean := (v_role = 'service_role' and v_uid is null);
begin
  if v_uid is null and not v_servico then
    raise exception 'nao autenticado' using errcode = '28000';
  end if;
  if not v_servico and not public.has_role(v_uid, 'admin') then
    raise exception 'somente admin registra liberacao de banco' using errcode = '42501';
  end if;
  if p_pr_numero is null or p_pr_numero <= 0 then
    raise exception 'pr_numero invalido';
  end if;
  if length(btrim(coalesce(p_commit_sha, ''))) < 7 then
    raise exception 'commit_sha invalido';
  end if;
  if length(btrim(coalesce(p_motivo, ''))) = 0 then
    raise exception 'motivo obrigatorio';
  end if;
  if length(btrim(coalesce(p_evidencia, ''))) = 0 then
    raise exception 'evidencia obrigatoria: registre a prova da liberacao';
  end if;
  if coalesce(p_ambiente, '') not in ('producao', 'homologacao', 'local') then
    raise exception 'ambiente invalido: %', p_ambiente;
  end if;

  if v_servico then
    v_autor := 'servico';
  else
    select coalesce(nullif(btrim(p.display_name), ''), nullif(btrim(p.email), ''), u.email, v_uid::text)
      into v_autor
      from auth.users u
      left join public.profiles p on p.id = u.id
     where u.id = v_uid;
  end if;

  insert into public.liberacoes_de_banco (
    pr_numero, commit_sha, motivo, evidencia, autor, autor_id, origem,
    ambiente, migrations_aplicadas
  )
  values (
    p_pr_numero, btrim(p_commit_sha), p_motivo, p_evidencia,
    coalesce(v_autor, 'desconhecido'), v_uid,
    case when v_servico then 'service_role' else 'admin' end,
    p_ambiente, coalesce(p_migrations_aplicadas, '{}')
  )
  on conflict (pr_numero, commit_sha) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.liberacoes_de_banco
     where pr_numero = p_pr_numero and commit_sha = btrim(p_commit_sha) limit 1;
    raise notice 'liberacao ja registrada para PR % commit %: id % (a nova chamada nao sobrescreve a trilha)', p_pr_numero, p_commit_sha, v_id;
  end if;
  return v_id;
end;
$$;
revoke all on function public.registrar_liberacao_de_banco(integer, text, text, text, text, text[])
  from public, anon, authenticated, service_role;
grant execute on function public.registrar_liberacao_de_banco(integer, text, text, text, text, text[])
  to authenticated, service_role;
