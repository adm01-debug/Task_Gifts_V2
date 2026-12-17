-- Prova que derrubar audit_lucky_wheel_prize() nao tira auditoria nenhuma:
-- o trigger continua na funcao nova e continua gravando a trilha.
do $$
begin
  if to_regprocedure('public.audit_lucky_wheel_prize()') is not null then
    raise exception 'audit_lucky_wheel_prize() ainda existe apos a migration';
  end if;
  if (select tgfoid::regproc::text from pg_trigger where tgname = 'lucky_wheel_prizes_audit') <> 'log_lucky_wheel_prize_change' then
    raise exception 'trigger lucky_wheel_prizes_audit nao aponta para log_lucky_wheel_prize_change';
  end if;
end $$;

insert into public.lucky_wheel_prizes (name, weight) values ('Balao', 10);
update public.lucky_wheel_prizes set weight = 20;
update public.lucky_wheel_prizes set updated_at = now();

do $$
declare v_audit integer;
begin
  select count(*) into v_audit from public.lucky_wheel_prize_audit;
  if v_audit <> 2 then
    raise exception 'esperava 2 linhas de auditoria (insert + update relevante), veio %', v_audit;
  end if;
end $$;
