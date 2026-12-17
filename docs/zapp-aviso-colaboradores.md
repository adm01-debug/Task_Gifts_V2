# Aviso aos colaboradores pelo Zapp Web V2

Regra de negocio: **toda mensagem aos colaboradores da Promo Brindes sai pelo Zapp Web V2**, para
contato individual e para grupos de trabalho. Nenhuma rota Bitrix24. Este documento registra o
caminho real, a evidencia de cada peca e o unico bloqueio que restou.

## O caminho

```
pg_cron  zapp-mensagens-pendentes-5min  (*/5)
   -> edge `zapp-mensagens` (Task_Gifts_V2)          acao: notificar_pendentes
        -> porta unica `external-send-message` (Zapp_Web_V2)
             -> Evolution (WhatsApp)
   -> tabela `zapp_mensagens` (uma linha por aviso, `notificacao_id` unico)
```

## Peca 1 — o job do cron: funcionando

`jobs_do_zapp` (scripts/db-audit/consultas.sql): job unico
`jobid=71 | zapp-mensagens-pendentes-5min | */5 * * * * | active=true | execucoes_ultima_hora=12`.

Antes do #911 o job tomava `401` do gateway do Supabase, porque a edge exigia JWT. O #911 ligou
`verify_jwt = false` em `supabase/config.toml` e o deploy foi forçado por `workflow_dispatch`
(run 49472968043, log `Deploying Function: zapp-mensagens (script size: 187 kB)`). Depois disso o
cron passou a **gravar** linhas em `zapp_mensagens`.

`execucoes_ultima_hora=12` para um passo de 5 min nao foi explicado; nao ha segundo job.

## Peca 2 — a edge: credencial

Sintoma medido: `saude_do_zapp` mostrava `mensagens=24 | por_status=zapp_indisponivel=24`, e a
chamada `{"acao":"diagnosticar"}` respondia
`{"ok":false,"motivo":"EXTERNAL_SEND_SECRET ausente nesta edge.","conexao":"desconhecida"}`.

- O `EXTERNAL_SEND_SECRET` guardado no cofre do Zapp esta invalido: a porta responde
  `401 {"error":"nao autorizado"}`.
- O #913 fez a edge aceitar `ZAPP_ENVIO_TOKEN` (`Authorization: Bearer`, service role do Zapp) alem
  do `x-cron-secret`, e mandar so o cabecalho que existe. `ZAPP_ENVIO_TOKEN` foi setado nos secrets
  do projeto no Supabase.
- Prova: `diagnosticar` passou a responder
  `{"ok":true,"conexao":"conectada","provedor":"zapp","colaboradores":7,"grupos":0}`.

## Peca 3 — a fila do cron

Com credencial o status mudou de `zapp_indisponivel` para `falhou` (`Zapp respondeu 400`), mas
`notificar_pendentes` continuava `{"tentadas":25,"enviadas":0,"semDestino":0}`: as 25 notificacoes
mais recentes, todas em `falhou`, ocupavam todas as rodadas e o aviso novo nunca era tentado. O #915
limita a janela a 7 dias e poe na frente quem nunca foi tentado.

## Peca 4 — o destino: o bloqueio que resta

Medido direto na porta `external-send-message` (project `promo_gifts`):

| destinatario | resposta da porta |
|---|---|
| `{"email": "<colaborador ja cadastrado>"}` | `400 {"error":"nenhum destinatario resolvido"}` |
| `{"email": "<e-mail novo, apos upsert>"}` | `400 {"error":"nenhum destinatario resolvido"}` |
| `{"phone": "5511..."}` | aceito, instancia `PRINCIPAL`, `failed` com `error_code: HTTP 500` |
| `action: "upsert_collaborator"` | `200`, e o e-mail aparece no `action: "list"` |

`resolveCollaborators` da porta monta o destino com `wa_jid` ou `phone_e164` do colaborador; e-mail
sozinho nao e canal. Em producao os 7 colaboradores do projeto `promo_gifts` estao **todos com
`phone_e164: null`**, e `saude_do_zapp` mostra `perfis_sem_telefone=8`.

Ou seja: **sem telefone cadastrado nao existe entrega**, nem por e-mail nem por WhatsApp. O cadastro
do colaborador com telefone e o dado que destrava a regra; ele pertence ao Departamento Pessoal.

## O que fazer quando o telefone existir

1. `profiles.phone` preenchido (dono do dado: Departamento Pessoal).
2. A edge ja cadastra o colaborador no Zapp sozinha no proximo envio (`upsert_collaborator`).
3. Conferir com `alcance_dos_colaboradores` que o perfil tem telefone e com `mensagens_do_zapp_por_erro`
   que o `falhou` deixa de aparecer; o esperado e `enviado`.
