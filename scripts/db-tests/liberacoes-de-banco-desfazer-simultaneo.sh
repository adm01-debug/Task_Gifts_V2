#!/usr/bin/env bash
# Item 6 do Opus: o desfazer (down.sql da #1312) rodando enquanto outra sessao
# tem INSERT na trilha sem COMMIT. Antes do conserto: B dizia 'vazia, pode sair',
# derrubava a tabela e o COMMIT de A virava ERROR: relation does not exist.
# Depois: B espera A terminar, conta 1 linha e recusa; tabela e linha ficam.
# Uso: PGHOST=/var/tmp/pgbuild PGPORT=55439 bash liberacoes-de-banco-desfazer-simultaneo.sh
set -uo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$AQUI/../.." && pwd)"
P="psql -U postgres -X -v ON_ERROR_STOP=0"
$P -q -f "$AQUI/esquema-liberacoes-de-banco.sql" > /dev/null 2>&1
$P -q -f "$REPO/supabase/migrations/20261302100000_registro_liberacoes_de_banco.sql" > /dev/null 2>&1
$P -q -f "$REPO/supabase/migrations/20261306000000_liberacao_de_banco_alcancavel_e_imutavel.sql" > /dev/null 2>&1
$P -q -c "insert into auth.users(id,email) values ('00000000-0000-0000-0000-00000000a0d1','admin@teste') on conflict do nothing;
insert into public.profiles(id,email,display_name) values ('00000000-0000-0000-0000-00000000a0d1','admin@teste','Admin Teste') on conflict do nothing;
insert into public.user_roles(user_id,role) values ('00000000-0000-0000-0000-00000000a0d1','admin') on conflict do nothing;" > /dev/null 2>&1
TMP="$(mktemp -d)"
( $P -At -c "begin; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000a0d1', true); set local role authenticated; select 'A: ' || public.registrar_liberacao_de_banco(1312,'078da852c','motivo A','prova A'); select pg_sleep(3); commit; select 'A: COMMIT ok';" 2>&1 | sed 's/^psql:[^ ]* //' ) > "$TMP/a.log" &
sleep 0.7
$P -f "$REPO/supabase/rollbacks/20261302100000_registro_liberacoes_de_banco.down.sql" 2>&1 | sed 's/^psql:[^ ]* //' | grep -E "NOTICE|ERROR|desfazer" | head -5 > "$TMP/b.log"
wait
echo "--- A:"; grep -E "^A:|ERROR" "$TMP/a.log"
echo "--- B:"; cat "$TMP/b.log"
echo "--- depois:"; $P -At -c "select 'tabela existe=' || (to_regclass('public.liberacoes_de_banco') is not null) || ', linhas=' || (select count(*) from public.liberacoes_de_banco)" 2>&1 | head -2
rm -rf "$TMP"
