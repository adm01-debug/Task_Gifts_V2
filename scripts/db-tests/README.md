# scripts/db-tests — testar RPC em Postgres descartável

Para provar o comportamento de uma função SQL **sem tocar o banco de produção**
(diagnóstico em produção é só leitura, conforme `AGENTS.md`).

```bash
scripts/db-tests/rodar.sh <migration> <arquivo-de-teste> [esquema-minimo-alternativo]
```

As quatro migrations da fase de servidor, cada uma com o esquema que ela precisa:

```bash
scripts/db-tests/rodar.sh supabase/migrations/20261232000000_compra_da_loja_atomica.sql \
                          scripts/db-tests/compra-da-loja.sql
```

```bash
scripts/db-tests/rodar.sh supabase/migrations/20261232010000_missao_e_kudos_no_servidor.sql \
                          scripts/db-tests/missao-e-kudos.sql esquema-missao-kudos.sql
```

```bash
scripts/db-tests/rodar.sh supabase/migrations/20261232020000_ponto_unico_por_dia.sql \
                          scripts/db-tests/ponto-unico-por-dia.sql esquema-ponto-e-trilha.sql
```

```bash
scripts/db-tests/rodar.sh supabase/migrations/20261232030000_progresso_de_trilha_no_servidor.sql \
                          scripts/db-tests/progresso-de-trilha.sql esquema-ponto-e-trilha.sql
```

Forjas críticas da economia (penalidade, vitrine de perfis, tabelas de jogo, duelos,
memória, raspadinha e desafios semanais):

```bash
scripts/db-tests/rodar.sh supabase/migrations/20261256000000_fecha_forjas_criticas_da_economia.sql \
                          scripts/db-tests/forjas-criticas.sql esquema-forjas-criticas.sql
```

Leitura de dado de usuário só para quem está logado (comentários, reações, notas de
quiz e avatar deixam de ser legíveis com a chave anônima):

```bash
scripts/db-tests/rodar.sh supabase/migrations/20261264000000_leitura_de_dados_de_usuario_so_autenticado.sql \
                          scripts/db-tests/leitura-de-dados-de-usuario.sql esquema-leitura-de-dados-de-usuario.sql
```

Segunda leva de segurança (S10 reset de senha por hierarquia, S15/S22/S21-A gabaritos
dos jogos, S16 bloqueio de login só para service_role):

```bash
scripts/db-tests/rodar.sh supabase/migrations/20261257000000_segunda_leva_seguranca.sql \
                          scripts/db-tests/segunda-leva.sql esquema-segunda-leva.sql
```

Cada arquivo de teste termina em `=== TODOS OS CASOS PASSARAM ===`; qualquer caso
que falhe aborta com `FALHOU: ...` por causa do `\set ON_ERROR_STOP on`.

Rodando dois de seguida, passe `PGPORT` diferente (`PGPORT=55433 ...`) ou apague
`/tmp/.s.PGSQL.<porta>*`: o socket do run anterior fica para trás.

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

Privilégios mínimos de `authenticated` (TRUNCATE/REFERENCES/TRIGGER e INSERT direto em `scratch_cards`):

```bash
PGPORT=55440 sudo -E scripts/db-tests/rodar.sh \
  supabase/migrations/20261238000000_privilegios_minimos_authenticated.sql \
  scripts/db-tests/privilegios-minimos.sql esquema-privilegios.sql
```

O esquema é o terceiro argumento e é relativo a `scripts/db-tests/`. Precisa de
`sudo` porque o script roda `su postgres` para subir o cluster.

Certificado de trilha emitido pelo banco (o colaborador não insere o próprio; com
`/dev/null` no lugar da migration o mesmo teste confirma o furo):

```bash
scripts/db-tests/rodar.sh supabase/migrations/20261301100000_certificado_pelo_servidor.sql \
                          scripts/db-tests/certificado-pelo-servidor.sql esquema-certificado-servidor.sql
```

Combo do dia sem gravação pelo cliente, e, na segunda parte, a proposta de pagá-lo pelo banco
(`docs/pendencias/17-combo-pago-pelo-banco.md`; mesmo controle com `/dev/null`):

```bash
scripts/db-tests/rodar.sh supabase/migrations/20261301100100_combo_calculado_no_servidor.sql \
                          scripts/db-tests/combo-no-servidor.sql esquema-combo-servidor.sql
```
