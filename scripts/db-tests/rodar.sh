#!/usr/bin/env bash
# Sobe um Postgres descartável, aplica o esquema mínimo + a migration pedida e
# roda o arquivo de teste. Nunca toca o banco de produção.
#
#   scripts/db-tests/rodar.sh supabase/migrations/20261232000000_compra_da_loja_atomica.sql \
#                             scripts/db-tests/compra-da-loja.sql
set -euo pipefail

# Ou os dois primeiro (migration e teste), ou so o teste: ai a suite diz qual e a
# migration (campo migrations do sugestao.yml, uma por suite).
if [ $# -eq 1 ]; then
  TESTE="$1"
  MIGRATION=""
else
  MIGRATION="${1:?informe a migration}"
  TESTE="${2:?informe o arquivo de teste}"
fi
# Antes: migrations que precisam rodar antes desta, separadas por dois-pontos
# (ex.: ANTES=20261304090000_peso_inicial_bonus_e_estorno.sql), so o nome do
# arquivo desta pasta de migrations.
# Sem ANTES na chamada, a definicao da suite vem de sugestao.yml (mesma pasta):
# o nome do arquivo no campo testes casa com o que veio aqui. Cada caso diz o
# esquema minimo, as migrations anteriores e a migration da suite.
ANTES="${ANTES:-}"
if [ -z "$ANTES" ] && [ -f "$(dirname "$0")/sugestao.yml" ]; then
  ANTES="$(awk -v alvo="$(basename "$TESTE")" '
    /^ *teste: / {
      linha = $0
      sub(/^ *teste: */, "", linha)
      if (linha == alvo) achou = 1
      else achou = 0
    }
    achou && /^ *antes:/ { dentro = 1; next }
    achou && dentro && /^ *- / { item = $0; sub(/^ *- */, "", item); printf "%s:", item; next }
    achou && dentro { dentro = 0 }
  ' "$(dirname "$0")/sugestao.yml")"
  ANTES="${ANTES%:}"
  if [ -z "${ESQUEMA_CHAMADO:-}" ]; then
    ESQUEMA="$(awk -v alvo="$(basename "$TESTE")" '
      /^ *teste: / { linha = $0; sub(/^ *teste: */, "", linha); achou = (linha == alvo) }
      achou && /^ *esquema: / { v = $0; sub(/^ *esquema: */, "", v); print v; exit }
    ' "$(dirname "$0")/sugestao.yml")"
  fi
fi
# 3o argumento opcional: esquema minimo alternativo (migrations fora da loja).
ESQUEMA_CHAMADO="${3:-}"

ESQUEMA_DEFAULT="esquema-minimo.sql"

# A area temporaria tem de ser do usuario que roda: como root, chown postgres da certo;
# como o dono, nao (Operation not permitted).
PGDATA="${PGDATA:-${TMPDIR:-/var/tmp}/pgtest-$$}"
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

limpar() {
  if [ "${SU_DEFINIDO:-}" = "1" ]; then
    su postgres -c "$BIN/pg_ctl -D $PGDATA stop -m immediate" >/dev/null 2>&1 || true
  else
    "$BIN/pg_ctl" -D "$PGDATA" stop -m immediate >/dev/null 2>&1 || true
  fi
  rm -rf "$PGDATA";
}
SU_DEFINIDO=""
trap limpar EXIT

rm -rf "$PGDATA"; mkdir -p "$PGDATA"; chmod 700 "$PGDATA"
SU="su postgres -c"
if [ "$(id -u)" -ne 0 ]; then chown postgres:postgres "$PGDATA" 2>/dev/null || SU=""; fi
if [ -n "$SU" ]; then
  SU_DEFINIDO=1
  su postgres -c "$BIN/initdb -U postgres -A trust -D $PGDATA" >/dev/null
  su postgres -c "$BIN/pg_ctl -D $PGDATA -o '-k "$PGDATA" -p $PORTA -c listen_addresses=' -l "$PGDATA/pg-teste.log" start" >/dev/null
else
  "$BIN/initdb" -U postgres -A trust -D "$PGDATA" >/dev/null
  "$BIN/pg_ctl" -D "$PGDATA" -o "-k $PGDATA -p $PORTA -c listen_addresses=" -l "$PGDATA/pg-teste.log" start >/dev/null
fi
sleep 2

psql -h "$PGDATA" -p "$PORTA" -U postgres -q -f "$AQUI/$ESQUEMA" >/dev/null 2>&1 || true
# anon/authenticated não existem fora do Supabase: os GRANT falham e tudo bem.
# A migration precisa aplicar sem erro que nao seja de papel do Supabase.
# Saida da migration vai para um arquivo: o teste e o que aparece na tela.
MIG_LOG="$(mktemp)"
MIG_DIR="$(cd "$(dirname "$MIGRATION")" && pwd)"
if [ -n "$ANTES" ]; then
  # migrations que ja estao na producao rodam primeiro, em silencio
  IFS=":" read -r -a ANTES_A <<< "$ANTES"
  for a in "${ANTES_A[@]}"; do
    psql -h "$PGDATA" -p "$PORTA" -U postgres -q -f "$MIG_DIR/$a" >>"$MIG_LOG" 2>&1 || true
  done
fi
psql -h "$PGDATA" -p "$PORTA" -U postgres -q -f "$MIGRATION" >>"$MIG_LOG" 2>&1 || true
ERROS="$(grep "^psql:.*ERROR" "$MIG_LOG" | grep -v "anon" | grep -v "authenticated" | grep -v "service_role" || true)"
if [ -n "$ERROS" ]; then
  printf "%s\n" "$ERROS" >&2
  echo "a migration nao aplicou limpa no banco de teste" >&2
  exit 1
fi
# O teste roda de dentro da pasta db-tests: os caminhos que ele cita sao do repositorio.
cd "$AQUI"
TESTE="$(basename "$TESTE")"
RAIZ="$(cd "$AQUI/../.." && pwd)"
psql -h "$PGDATA" -p "$PORTA" -U postgres -v raiz="$RAIZ" -f "$TESTE"
STATUS=$?
rm -f "$MIG_LOG"
exit $STATUS
