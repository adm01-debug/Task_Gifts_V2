\set ON_ERROR_STOP off
-- dados
insert into public.profiles values ('11111111-1111-1111-1111-111111111111', 100);
insert into public.shop_rewards (id, name, price_coins, stock) values
  ('22222222-2222-2222-2222-222222222222', 'Caneca', 50, 1),
  ('33333333-3333-3333-3333-333333333333', 'Camiseta', 80, null);
insert into public.shop_promotions (reward_id, title, discount_percent, ends_at, max_claims, current_claims)
  values ('33333333-3333-3333-3333-333333333333', 'Relampago 50%', 50, now() + interval '1 hour', 1, 0);
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

\echo '--- 1) compra normal: cobra o preco do BANCO (50), nao o que o cliente quiser'
select * from public.purchase_shop_reward('22222222-2222-2222-2222-222222222222', 1);
\echo '--- saldo e estoque depois'
select coins from public.profiles; select stock from public.shop_rewards where id='22222222-2222-2222-2222-222222222222';

\echo '--- 2) estoque zerado: segunda compra deve falhar'
select * from public.purchase_shop_reward('22222222-2222-2222-2222-222222222222', 1);

\echo '--- 3) promocao ativa: 80 com 50% = 40, e o contador sobe'
select unit_price, total_coins, coins_restantes from public.purchase_shop_reward('33333333-3333-3333-3333-333333333333', 1);
select current_claims, max_claims from public.shop_promotions;

\echo '--- 4) limite da promocao estourado: proxima compra paga o preco cheio (80), nao o promocional'
select unit_price, total_coins from public.purchase_shop_reward('33333333-3333-3333-3333-333333333333', 1);
select coins from public.profiles;

\echo '--- 5) saldo insuficiente: deve falhar e NAO registrar compra'
select * from public.purchase_shop_reward('33333333-3333-3333-3333-333333333333', 1);
\echo '--- compras registradas (devem ser 3: caneca, camiseta promo, camiseta cheia)'
select count(*) as compras, sum(total_coins) as total from public.shop_purchases;

\echo '--- 6) sem sessao: deve falhar'
reset request.jwt.claim.sub;
select * from public.purchase_shop_reward('33333333-3333-3333-3333-333333333333', 1);
