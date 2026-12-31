#!/usr/bin/env bash
# Sobe um Postgres descartável, aplica o esquema mínimo + a migration pedida e
# roda o arquivo de teste. Nunca toca o banco de produção.
#
#   scripts/db-tests/rodar.sh supabase/migrations/20261232000000_compra_da_loja_atomica.sql \
#                             scripts/db-tests/compra-da-loja.sql
set -euo pipefail

# Ou os dois primeiro (migration e teste), ou so o teste: ai a suite diz qual e a
# migration no sugestao.yml (campo migrations).
AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../.." && pwd)"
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
ANTES="${ANTES:-}"
# 3o argumento opcional: esquema minimo alternativo (migrations fora da loja).
# Sem o 3o argumento, o esquema minimo vem do sugestao.yml, pelo nome do teste.
YML="$AQUI/sugestao.yml"
ALVO_YML="$(basename "$TESTE")"
do_yml() {
  if [ -f "$YML" ]; then
    python3 "$AQUI/.ler-sugestao.py" "$YML" "$ALVO_YML" "$1" 2>/dev/null || true
  fi
}
ESQUEMA="${3:-$(do_yml esquema)}"
if [ -z "$ESQUEMA" ] || [ ! -f "$AQUI/$ESQUEMA" ]; then
  ESQUEMA="esquema-minimo.sql"
fi
# A suite pode trazer mais de uma migration, na ordem de aplicacao.
SUITE_MIGRACOES=""
if [ -z "$MIGRATION" ]; then
  SUITE_MIGRACOES="$(do_yml migrations)"
  if [ -z "$SUITE_MIGRACOES" ]; then
    echo "informe a migration (ou aponte-a no sugestao.yml)" >&2
    exit 2
  fi
  MIGRATION="${SUITE_MIGRACOES%%:*}"
fi
if [ -z "${ANTES:-}" ]; then ANTES="$(do_yml antes)"; fi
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

# anon/authenticated nao existem fora do Supabase: estes dois erros sao esperados
# e o resto do esquema tem que aplicar limpo.
ESQ_LOG="$(mktemp)"
psql -v ON_ERROR_STOP=0 -h "$PGDATA" -p "$PORTA" -U postgres -v raiz="$RAIZ" -q -f "$AQUI/$ESQUEMA" >"$ESQ_LOG" 2>&1 || true
ERROS_ESQ="$(grep "ERROR" "$ESQ_LOG" | grep -v 'role "anon"' | grep -v 'role "authenticated"' | grep -v 'role "service_role"' || true)"
if [ -n "$ERROS_ESQ" ]; then
  printf "%s\n" "$ERROS_ESQ" >&2
  echo "o esquema minimo nao aplicou limpo no banco de teste" >&2
  exit 1
fi
rm -f "$ESQ_LOG"
# anon/authenticated não existem fora do Supabase: os GRANT falham e tudo bem.
# A migration precisa aplicar sem erro que nao seja de papel do Supabase.
# Saida da migration vai para um arquivo: o teste e o que aparece na tela.
MIG_LOG="$(mktemp)"
# Migration da suite: nome puro, na pasta do repositorio. Caminho solto: onde ele
# aponta.
if [ -n "$SUITE_MIGRACOES" ]; then
  MIG_DIR="$(cd "$AQUI/../../supabase/migrations" && pwd)"
else
  MIG_DIR="$(cd "$(dirname "$MIGRATION")" && pwd)"
fi
if [ -n "$ANTES" ]; then
  # migrations que ja estao na producao rodam primeiro, em silencio
  IFS=":" read -r -a ANTES_A <<< "$ANTES"
  for a in "${ANTES_A[@]}"; do
    psql -h "$PGDATA" -p "$PORTA" -U postgres -q -f "$MIG_DIR/$a" >>"$MIG_LOG" 2>&1 || true
  done
fi
if [ -n "$SUITE_MIGRACOES" ]; then
  IFS=":" read -r -a SUITE_A <<< "$SUITE_MIGRACOES"
  for m in "${SUITE_A[@]}"; do
    psql -h "$PGDATA" -p "$PORTA" -U postgres -q -f "$MIG_DIR/$m" >>"$MIG_LOG" 2>&1 || true
  done
else
  psql -h "$PGDATA" -p "$PORTA" -U postgres -q -f "$MIGRATION" >>"$MIG_LOG" 2>&1 || true
fi
ERROS="$(grep "^psql:.*ERROR" "$MIG_LOG" | grep -v "anon" | grep -v "authenticated" | grep -v "service_role" || true)"
if [ -n "$ERROS" ]; then
  printf "%s\n" "$ERROS" >&2
  echo "a migration nao aplicou limpa no banco de teste" >&2
  exit 1
fi
if [ "${MOSTRAR_APLICACAO:-}" = "1" ]; then
  echo "--- tudo o que o ensaio escreveu ---" >&2
  grep -v "already exists, skipping" "$MIG_LOG" >&2 || true
  echo "--- fim ---" >&2
fi
# O teste roda de dentro da pasta db-tests: os caminhos que ele cita sao do repositorio.
# O que nao aplicou limpo, com as linhas exatas. Sem isso o teste falha longe
# da causa e parece defeito do teste.
if [ "${MOSTRAR_APLICACAO:-}" = "1" ]; then
  echo "--- o que nao aplicou limpo no ensaio ---" >&2
  grep -n "ERROR" "$MIG_LOG" | head -20 >&2 || true
  echo "--- fim ---" >&2
fi
# Teste de supabase/tests vem por caminho do repositorio: o cd abaixo nao pode
# apaga-lo. So o nome puro chega aqui.
TESTE_ORIGEM="$(cd "$(dirname "$TESTE")" && pwd)/$(basename "$TESTE")"
cd "$AQUI"
if [ -f "$TESTE_ORIGEM" ]; then TESTE="$TESTE_ORIGEM"; else TESTE="$(basename "$TESTE")"; fi
RAIZ="$(cd "$AQUI/../.." && pwd)"
psql -h "$PGDATA" -p "$PORTA" -U postgres -v raiz="$RAIZ" -f "$TESTE"
STATUS=$?
rm -f "$MIG_LOG"
exit $STATUS
