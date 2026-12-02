# scripts/db-tests — testar RPC em Postgres descartável

Para provar o comportamento de uma função SQL **sem tocar o banco de produção**
(diagnóstico em produção é só leitura, conforme `AGENTS.md`).

```bash
scripts/db-tests/rodar.sh supabase/migrations/20261232000000_compra_da_loja_atomica.sql \
                          scripts/db-tests/compra-da-loja.sql
```

Sobe um Postgres novo em `/var/tmp`, aplica `esquema-minimo.sql` (as tabelas que
a função usa, mais um `auth.uid()` que lê o GUC `request.jwt.claim.sub`, como o
Supabase faz), aplica a migration e roda o teste. Ao sair, derruba e apaga tudo.

O esquema aqui é **mínimo de propósito**: só as colunas que a função toca. Ele
não substitui o banco real — serve para travar lógica (preço, estoque, limite,
saldo, concorrência), não o schema completo nem RLS.

Teste de concorrência (5 compras simultâneas do último item):

```bash
for i in 1 2 3 4 5; do
  psql -h /tmp -p 55432 -U postgres -tAc "
    set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
    select total_coins from public.purchase_shop_reward('<reward>', 1);" &
done; wait
```
