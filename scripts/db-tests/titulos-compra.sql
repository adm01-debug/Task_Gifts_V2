\set ON_ERROR_STOP off
begin;
select case when (select count(*) from public.custom_titles where name='Cliente da casa') is not null then 'ok: seed unico' else 'FALHOU: seed duplicado' end;
delete from public.custom_titles where name='Casa';
insert into public.profiles (id, level) values
 ('00000000-0000-0000-0000-000000000001', 1),
 ('00000000-0000-0000-0000-000000000002', 1);
select public._grant_titles_internal('00000000-0000-0000-0000-000000000001');
select public._grant_titles_internal('00000000-0000-0000-0000-000000000002');
select case when (select count(*) from public.user_titles)=0 then 'ok: sem compra nao recebe' else 'FALHOU: sem compra recebeu' end;
select case when (select count(*) from public.notifications)=0 then 'ok: sem aviso indevido' else 'FALHOU: aviso indevido' end;
insert into public.shop_purchases (user_id, status) values ('00000000-0000-0000-0000-000000000001','pending');
select public._grant_titles_internal('00000000-0000-0000-0000-000000000001') as recebidos;
select case when (select count(*) from public.user_titles where user_id='00000000-0000-0000-0000-000000000001')=1 then 'ok: com compra recebe 1' else 'FALHOU: com compra nao recebeu' end;
select case when (select count(*) from public.notifications)=1 then 'ok: um aviso' else 'FALHOU: aviso' end;
select public._grant_titles_internal('00000000-0000-0000-0000-000000000001');
select case when (select count(*) from public.notifications)=1 then 'ok: 2a chamada nao duplica aviso' else 'FALHOU: aviso duplicado' end;
select case when (select count(*) from public.user_titles where user_id='00000000-0000-0000-0000-000000000002')=0 then 'ok: outro perfil segue sem titulo' else 'FALHOU: vazou' end;
rollback;
