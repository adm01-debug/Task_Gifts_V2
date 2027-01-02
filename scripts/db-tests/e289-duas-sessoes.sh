#!/bin/bash
# E289: duas sessoes reais ao mesmo tempo na mesma tarefa. Grava no banco:
# usar SOMENTE em banco descartavel. Uso: e289-duas-sessoes.sh <URL>
set -u
U=${1:?uso: e289-duas-sessoes.sh <URL do banco descartavel>}
Q() { psql "$U" -XAtq -v ON_ERROR_STOP=1 -c "$1"; }
P=55555555-5555-5555-5555-555555555555
C=e5000000-0000-0000-0000-000000000001
Q "DO \$\$ BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    INSERT INTO auth.users (id, email) VALUES ('$P', 'par@promo.test') ON CONFLICT (id) DO NOTHING; END IF;
  INSERT INTO public.profiles (id, email, display_name) VALUES ('$P', 'par@promo.test', 'Par') ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.colaborador_vinculo (dp_colaborador_id, user_id, email, vinculado_por)
    VALUES ('$C', '$P', 'par@promo.test', '$P') ON CONFLICT DO NOTHING;
  INSERT INTO public.tarefa_pontuacao_config (id) VALUES (true) ON CONFLICT (id) DO NOTHING;
  UPDATE public.tarefa_pontuacao_config SET xp_padrao = 50, coins_padrao = 25 WHERE id;
END \$\$;" || exit 1

# chamada <evento> <tipo> <versao> <dono> <colaborador ou vazio>
chamada() {
  echo "SELECT (r->>'aplicado')||'/'||coalesce(r->>'pontuou','-') FROM public.aplicar_evento_tarefa('$1','tarefa.$2','promo-tarefas',now(),
    jsonb_build_object('tarefa_dono_id','$4','dp_colaborador_id','$5'),
    jsonb_build_object('sistema_dono','promo-tarefas','versao_dono',$3,'origem','regra')) r;"
}
uid() { cat /proc/sys/kernel/random/uuid; }
falhas=0
# par <nome> <tipo1> <colab1> <tipo2> <colab2> <com estado previo: 0|1> <mesmo evento: 0|1>
par() {
  local dono ev1 ev2 v=1 a b ra rb T
  dono=$(uid); ev1=$(uid); ev2=$(uid); [ "$7" = 1 ] && ev2=$ev1
  if [ "$6" = 1 ]; then Q "$(chamada "$(uid)" criada 1 $dono $C)" >/dev/null || exit 1; v=2; fi
  T=$(mktemp -d)
  psql "$U" -XAtq -v ON_ERROR_STOP=1 >"$T/a" 2>&1 <<SQL &
BEGIN;
$(chamada $ev1 $2 $v $dono "$3")
SELECT pg_sleep(2);
COMMIT;
SQL
  sleep 0.7
  b=$(Q "$(chamada $ev2 $4 $([ $4 = reaberta ] && echo $((v+1)) || echo $v) $dono "$5")" 2>&1)
  wait
  a=$(head -1 "$T/a"); rm -rf "$T"
  # creditos validos, se o registro concorda com eles e se a situacao da tarefa concorda
  r=$(Q "WITH t AS (SELECT id, status FROM public.external_tasks WHERE tarefa_dono_id='$dono'),
    g AS (SELECT count(*) n FROM public.economy_grants g, t WHERE g.source_id=t.id::text AND g.revoked_at IS NULL AND g.amount>0)
    SELECT g.n || ' ' || t.status FROM g, t")
  local n=${r% *} st=${r#* } ok=1
  case "$n $st" in "2 done"|"0 pending") ;; *) ok=0 ;; esac
  [ $(echo "$a $b" | grep -o '/true' | wc -l) -gt 1 ] && ok=0
  [ $ok = 1 ] || falhas=$((falhas+1))
  echo "$([ $ok = 1 ] && echo OK || echo FALHA) $1: sessao1=$a sessao2=$b creditos=$n tarefa=$st"
}
for previo in 0 1; do
  s=$([ $previo = 1 ] && echo "com estado" || echo "primeiro aviso")
  par "duas conclusoes, $s" concluida $C concluida $C $previo 0
  par "mesmo evento, $s" concluida $C concluida $C $previo 1
  par "conclusao e sem responsavel, $s" concluida $C concluida "" $previo 0
  par "conclusao e reabertura, $s" concluida $C reaberta "" $previo 0
done
saldo=$(Q "SELECT (p.xp = coalesce(sum(g.amount) FILTER (WHERE g.credit='xp'),0)) AND (p.coins = coalesce(sum(g.amount) FILTER (WHERE g.credit='coins'),0))
  FROM public.profiles p LEFT JOIN public.economy_grants g ON g.user_id=p.id AND g.revoked_at IS NULL WHERE p.id='$P' GROUP BY p.xp, p.coins")
[ "$saldo" = t ] || falhas=$((falhas+1))
echo "saldo igual a soma dos creditos validos: $saldo | falhas: $falhas"
[ $falhas = 0 ]
