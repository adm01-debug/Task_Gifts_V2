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
# A definicao da suite (esquema minimo, migrations anteriores e migrations da
# propria suite) fica no sugestao.yml, casada pelo nome do arquivo de teste.
# Chamada sem ANTES so acrescenta o que faltar; argumento explicito sempre vence.
AQUI="$(cd "$(dirname "$0")" && pwd)"
ESQUEMA_CHAMADO="${3:-}"
ANTES_CHAMADO="${ANTES:-}"
YML="$(dirname "$0")/sugestao.yml"
# Le um campo do sugestao.yml para o teste pedido. Com argumento, le lista.
campo_do_yml() {
  local campo="$1" lista="${2:-0}"
  [ -f "$YML" ] || return 0
  case "$lista" in
    0) awk -v alvo="$ALVO_YML" -v campo="$campo" '
         /^ *teste: / {
           linha = $0
           sub(/^ *teste: */, "", linha)
           if (linha == alvo) achou = 1
           next
         }
         achou && $0 ~ ("^ *" campo ": *[^ ]") {
           v = $0
           sub("^ *" campo ": *", "", v)
           print v
           exit
         }
       ' "$YML" ;;
    *) awk -v alvo="$ALVO_YML" -v campo="$campo" '
         /^ *teste: / {
           linha = $0
           sub(/^ *teste: */, "", linha)
           if (linha == alvo) achou = 1
           next
         }
         achou && $0 ~ ("^ *" campo ": *$") { dentro = 1; next }
         achou && dentro && /^ *- / {
           item = $0
           sub(/^ *- */, "", item)
           printf "%s:", item
           next
         }
         achou && dentro { dentro = 0 }
       ' "$YML" ;;
  esac
}
# o teste pode chegar com caminho: o sugestao.yml traz so o nome do arquivo
ALVO_YML="$(basename "$TESTE")"
if [ -z "$ESQUEMA_CHAMADO" ]; then
  do_yml="$(campo_do_yml esquema 0)"; ESQUEMA="${do_yml:-esquema-minimo.sql}"
else
  ESQUEMA="$ESQUEMA_CHAMADO"
fi
SUITE_MIGRACOES=""
if [ -z "$ANTES_CHAMADO" ]; then ANTES="$(campo_do_yml antes 1)"; else ANTES="$ANTES_CHAMADO"; fi
ANTES="${ANTES%:}"
if [ -z "$MIGRATION" ]; then
  SUITE_MIGRACOES="$(campo_do_yml migrations 1)"
  SUITE_MIGRACOES="${SUITE_MIGRACOES%:}"
fi

# 3o argumento opcional: esquema minimo alternativo (migrations fora da loja).
if [ -n "$ESQUEMA_CHAMADO" ]; then ESQUEMA="$ESQUEMA_CHAMADO"; fi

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
if [ -z "$MIGRATION" ] && [ -z "$SUITE_MIGRACOES" ]; then
  echo "informe a migration (ou aponte-a no sugestao.yml)" >&2
  exit 2
fi
if [ -n "$SUITE_MIGRACOES" ]; then
  MIGRAR=()
  IFS=":" read -r -a MIGRAR <<< "$SUITE_MIGRACOES"
  MIG_DIR="$AQUI/../../supabase/migrations"
else
  MIGRAR=("$(basename "$MIGRATION")")
  MIG_DIR="$(cd "$(dirname "$MIGRATION")" && pwd)"
fi
if [ -n "$ANTES" ]; then
  # migrations que ja estao na producao rodam primeiro, em silencio
  IFS=":" read -r -a ANTES_A <<< "$ANTES"
  for a in "${ANTES_A[@]}"; do
    psql -h "$PGDATA" -p "$PORTA" -U postgres -q -f "$MIG_DIR/$a" >>"$MIG_LOG" 2>&1 || true
  done
fi
for m in "${MIGRAR[@]}"; do
  psql -h "$PGDATA" -p "$PORTA" -U postgres -q -f "$MIG_DIR/$m" >>"$MIG_LOG" 2>&1 || true
done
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
exit $STATUSif [ ! -f "$AQUI/$ESQUEMA" ]; then
  ESQUEMA="esquema-minimo.sql"
fi

# 3o argumento opcional: esquema minimo alternativo (migrations fora da loja).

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
if [ -n "$SUITE_MIGRACOES" ]; then
  MIGRAR=()
  IFS=":" read -r -a MIGRAR <<< "$SUITE_MIGRACOES"
  MIG_DIR="$AQUI/../../supabase/migrations"
else
  MIGRAR=("$(basename "$MIGRATION")")
  MIG_DIR="$(cd "$(dirname "$MIGRATION")" && pwd)"
fi
if [ -n "$ANTES" ]; then
  # migrations que ja estao na producao rodam primeiro, em silencio
  IFS=":" read -r -a ANTES_A <<< "$ANTES"
  for a in "${ANTES_A[@]}"; do
    psql -h "$PGDATA" -p "$PORTA" -U postgres -q -f "$MIG_DIR/$a" >>"$MIG_LOG" 2>&1 || true
  done
fi
for m in "${MIGRAR[@]}"; do
  psql -h "$PGDATA" -p "$PORTA" -U postgres -q -f "$MIG_DIR/$m" >>"$MIG_LOG" 2>&1 || true
done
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
