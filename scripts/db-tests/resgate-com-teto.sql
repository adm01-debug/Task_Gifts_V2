-- scripts/db-tests/rodar.sh supabase/migrations/20261301200200_resgate_nao_cobra_acima_do_exibido.sql \
--   scripts/db-tests/resgate-com-teto.sql esquema-loja-admin-e-teto.sql
\set ON_ERROR_STOP on

insert into profiles values ('00000000-0000-0000-0000-0000000000e1', 1000);
insert into shop_rewards (id, name, price_coins, stock) values ('00000000-0000-0000-0000-0000000000b1', 'caneca', 100, 5);
-- Promoção de 20% que acabou de vencer: a tela ainda mostrava 80.
insert into shop_promotions (reward_id, discount_percent, ends_at)
  values ('00000000-0000-0000-0000-0000000000b1', 20, now() - interval '1 second');

create function public.confere(p_ok boolean, p_caso text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FALHOU: %', p_caso; end if;
  raise notice 'OK: %', p_caso;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
set role authenticated;

do $$
begin
  begin
    perform * from purchase_shop_reward_com_teto('00000000-0000-0000-0000-0000000000b1', 1,
      '00000000-0000-0000-0000-000000000c01', 80);
    raise exception 'FALHOU: cobrou acima do exibido';
  exception when sqlstate '22023' then
    if sqlerrm <> 'preco mudou' then raise; end if;
    raise notice 'OK: recusa quando o total passa do exibido';
  end;
end $$;
reset role;
select confere((select coins from profiles) = 1000, 'saldo intacto após a recusa');
select confere((select stock from shop_rewards) = 5, 'estoque intacto após a recusa');
select confere((select count(*) from shop_purchases) = 0, 'nenhuma compra gravada');
set role authenticated;

-- Confirmando pelo preço cheio, a mesma chave compra normalmente.
select confere(total_coins = 100 and not already_processed, 'com o total certo a compra passa')
  from purchase_shop_reward_com_teto('00000000-0000-0000-0000-0000000000b1', 1,
    '00000000-0000-0000-0000-000000000c01', 100);
-- Repetir a operação devolve a compra original, mesmo com teto menor.
select confere(total_coins = 100 and already_processed, 'repetição não cobra nem recusa')
  from purchase_shop_reward_com_teto('00000000-0000-0000-0000-0000000000b1', 1,
    '00000000-0000-0000-0000-000000000c01', 80);

-- Promoção vigente: cobrar MENOS que o exibido é aceito.
reset role;
update shop_promotions set ends_at = now() + interval '1 day';
set role authenticated;
select confere(total_coins = 80, 'promoção vigente cobra o desconto')
  from purchase_shop_reward_com_teto('00000000-0000-0000-0000-0000000000b1', 1,
    '00000000-0000-0000-0000-000000000c02', 100);
reset role;
select confere((select coins from profiles) = 820, 'saldo final 1000 - 100 - 80');
select confere((select current_claims from shop_promotions) = 1, 'contador da promoção conta só a compra feita');

-- A função antiga segue igual para o front já publicado.
set role authenticated;
select confere(total_coins = 80, 'purchase_shop_reward continua funcionando')
  from purchase_shop_reward('00000000-0000-0000-0000-0000000000b1', 1, null);
reset role;
select confere(not has_function_privilege('anon', 'public.purchase_shop_reward_com_teto(uuid,integer,uuid,integer)', 'execute'), 'anon não executa');

\echo '=== TODOS OS CASOS PASSARAM ==='
