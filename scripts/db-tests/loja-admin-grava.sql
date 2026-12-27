-- scripts/db-tests/rodar.sh supabase/migrations/20261301200100_loja_admin_volta_a_gravar.sql \
--   scripts/db-tests/loja-admin-grava.sql esquema-loja-admin-e-teto.sql
\set ON_ERROR_STOP on

-- a1 = admin, a2 = admin com 2FA, e1 = colaborador.
insert into user_roles values ('00000000-0000-0000-0000-0000000000a1', 'admin'),
                              ('00000000-0000-0000-0000-0000000000a2', 'admin');
insert into user_two_factor values ('00000000-0000-0000-0000-0000000000a2', true);

set role authenticated;

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
insert into shop_rewards (id, name) values ('00000000-0000-0000-0000-0000000000b1', 'caneca');
update shop_rewards set price_coins = 80 where id = '00000000-0000-0000-0000-0000000000b1';
insert into shop_promotions (reward_id, discount_percent) values ('00000000-0000-0000-0000-0000000000b1', 10);
update shop_promotions set discount_percent = 20;

-- Colaborador continua sem escrever: quem decide é a RLS.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
do $$
begin
  begin
    insert into shop_rewards (name, price_coins) values ('forjada', 0);
    raise exception 'FALHOU: colaborador criou recompensa';
  exception when insufficient_privilege then raise notice 'OK: colaborador não cria recompensa'; end;
  begin
    insert into shop_promotions (reward_id, discount_percent) values ('00000000-0000-0000-0000-0000000000b1', 100);
    raise exception 'FALHOU: colaborador criou promoção';
  exception when insufficient_privilege then raise notice 'OK: colaborador não cria promoção'; end;
end $$;
update shop_rewards set price_coins = 0;
delete from shop_promotions;
reset role;
do $$
begin
  if (select price_coins from shop_rewards) <> 80 or (select count(*) from shop_promotions) <> 1 then
    raise exception 'FALHOU: colaborador alterou ou apagou';
  end if;
  raise notice 'OK: colaborador não altera nem apaga';
end $$;

-- A guarda do 2FA continua valendo na recompensa.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
do $$
begin
  begin
    update shop_rewards set price_coins = 1;
    raise exception 'FALHOU: admin com 2FA sem o código alterou preço';
  exception when insufficient_privilege then raise notice 'OK: admin sem o código não altera preço'; end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
delete from shop_promotions;

\echo '=== TODOS OS CASOS PASSARAM ==='
