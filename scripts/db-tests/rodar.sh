#!/usr/bin/env bash
# Sobe um Postgres descartável, aplica o esquema mínimo + a migration pedida e
# roda o arquivo de teste. Nunca toca o banco de produção.
#
#   scripts/db-tests/rodar.sh supabase/migrations/20261232000000_compra_da_loja_atomica.sql \
#                             scripts/db-tests/compra-da-loja.sql
set -euo pipefail

MIGRATION="${1:?informe a migration}"
TESTE="${2:?informe o arquivo de teste}"
# 3o argumento opcional: esquema minimo alternativo (migrations fora da loja).
ESQUEMA="${3:-esquema-minimo.sql}"
PGDATA="${PGDATA:-/var/tmp/pgtest-$$}"
PORTA="${PGPORT:-55432}"
# Precisa de servidor, nao so clientes: em algumas maquinas a versao mais nova de
# /usr/lib/postgresql/*/bin traz psql sem initdb/pg_ctl.
BIN="$(for d in $(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V); do
         if [ -x "$d/initdb" ] && [ -x "$d/pg_ctl" ]; then echo "$d"; fi
       done | tail -1)"
if [ -z "$BIN" ]; then
  echo "nenhuma instalacao do Postgres com servidor (initdb/pg_ctl) em /usr/lib/postgresql/*/bin" >&2
  exit 1
fi
AQUI="$(cd "$(dirname "$0")" && pwd)"

limpar() { su postgres -c "$BIN/pg_ctl -D $PGDATA stop -m immediate" >/dev/null 2>&1 || true; rm -rf "$PGDATA"; }
trap limpar EXIT

rm -rf "$PGDATA"; mkdir -p "$PGDATA"; chown postgres:postgres "$PGDATA"; chmod 700 "$PGDATA"
su postgres -c "$BIN/initdb -U postgres -A trust -D $PGDATA" >/dev/null
su postgres -c "$BIN/pg_ctl -D $PGDATA -o '-k /tmp -p $PORTA -c listen_addresses=' -l /tmp/pg-teste.log start" >/dev/null
sleep 2

psql -h /tmp -p "$PORTA" -U postgres -q -f "$AQUI/$ESQUEMA" >/dev/null 2>"${ESQ_LOG:-/dev/null}" || true
# anon/authenticated não existem fora do Supabase: os GRANT falham e tudo bem.
# A migration precisa aplicar sem erro que nao seja de papel do Supabase.
# Saida da migration vai para um arquivo: o teste e o que aparece na tela.
MIG_LOG="$(mktemp)"
psql -h /tmp -p "$PORTA" -U postgres -q -f "$MIGRATION" >"$MIG_LOG" 2>&1 || true
ERROS="$(grep "^psql:.*ERROR" "$MIG_LOG" | grep -v "anon" | grep -v "authenticated" | grep -v "service_role" || true)"
if [ -n "$ERROS" ]; then
  printf "%s\n" "$ERROS" >&2
  echo "a migration nao aplicou limpa no banco de teste" >&2
  exit 1
fi
psql -h /tmp -p "$PORTA" -U postgres -f "$TESTE"
STATUS=$?
rm -f "$MIG_LOG"
exit $STATUS
