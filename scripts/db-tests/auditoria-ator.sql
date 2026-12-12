-- O cliente antigo gravava `user_id` = alvo do evento; a policy recusava e o
-- erro era engolido. Depois do ajuste, `user_id` é o ator da sessão e o alvo
-- vai em `metadata.subject_user_id`.
\set ON_ERROR_STOP on

begin;
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

do $$
begin
  begin
    insert into public.audit_logs (user_id, action, entity_type)
      values ('22222222-2222-2222-2222-222222222222', 'kudos_received', 'kudos');
    raise exception 'FALHA: insert em nome de terceiro passou pela policy';
  exception when insufficient_privilege then
    raise notice 'OK: policy recusou insert em nome de terceiro';
  end;
end $$;

insert into public.audit_logs (user_id, action, entity_type, metadata)
  values (
    '11111111-1111-1111-1111-111111111111',
    'kudos_received',
    'kudos',
    '{"subject_user_id":"22222222-2222-2222-2222-222222222222"}'::jsonb
  );
\echo 'OK: insert como ator da sessao aceito'
commit;

select count(*) = 1 as uma_linha_gravada from public.audit_logs;
select user_id = '11111111-1111-1111-1111-111111111111' as user_id_e_o_ator,
       metadata->>'subject_user_id' = '22222222-2222-2222-2222-222222222222' as alvo_em_metadata
  from public.audit_logs;
