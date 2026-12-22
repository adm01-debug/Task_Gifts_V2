# Aviso aos colaboradores pelo Zapp Web V2

Regra de negocio: **toda mensagem aos colaboradores da Promo Brindes sai pelo Zapp Web V2**, para
contato individual e para grupos de trabalho. Nenhuma rota Bitrix24. Este documento registra o
caminho real (codigo da v45 publicada em 21/12/2026), a evidencia de cada peca e os bloqueios que
restam.

## O caminho

```
pg_cron  zapp-mensagens-pendentes-5min  (*/5)
   -> edge `zapp-mensagens` (Task_Gifts_V2)          acao: notificar_pendentes
        -> porta unica `external-send-message` (Zapp_Web_V2)
             -> Evolution (WhatsApp)
   -> tabela `zapp_mensagens` (uma linha por aviso, `notificacao_id` unico)
```

## Peca 1 — o job do cron: funcionando

`cron.job` (medido no banco do Gifts em 21/12/2026): job unico
`jobid=78 | zapp-mensagens-pendentes-5min | */5 * * * * | active=true`.
Dispara `net.http_post` para `/functions/v1/zapp-mensagens` com o cabecalho
`x-internal-secret` (`_internal.dispatch_config.cron_secret`) e o corpo
`{"acao":"notificar_pendentes"}`.

Antes do #911 o job tomava `401` do gateway do Supabase, porque a edge exigia JWT. O #911 ligou
`verify_jwt = false` em `supabase/config.toml`; desde entao o cron grava e responde.
Ultimas respostas em `net._http_response` (17:30 a 17:50 UTC de 21/12/2026, HTTP 200):
`{"tentadas":0,"enviadas":0,"semDestino":0,"emEspera":0}`. O zero e explicado na Peca 3.

## Peca 2 — a edge: credencial unica (`x-cron-secret`)

Desde a v45 (#950) a edge fala com a porta **somente** com o cabecalho
`x-cron-secret: EXTERNAL_SEND_SECRET`; nao existe mais `Authorization: Bearer` nem
`ZAPP_ENVIO_TOKEN` no fluxo de envio. O comentario de `chamarEnvio` registra o motivo: a porta
publicada tem um unico gate, e manter o Bearer junto de um segredo invalido so fazia o `401` parecer
falta de token.

Evidencia no bundle publicado (Management API, 21/12/2026): `upsert_collaborator` = 0 ocorrencias;
15 marcadores do codigo novo (`RECUSAS_DE_DESTINATARIO`, `colaborador_sem_whatsapp`, `viaGrupo`).

`diagnosticar` chama `action: "list"` na porta e respondeu
`{"ok":false,"motivo":"Zapp recusou o envio.","conexao":"desconhecida"}`. Em `erroDoZapp` essa
mensagem e o status **>= 500** (401 seria "Credencial ... recusada", 403 "sem permissao", 503 "canal
nao configurado") — ou seja, a credencial passou e a **porta do Zapp** falhou ao listar.
`listIdentities` do Zapp (main `ee14dea66e1`) faz select em `external_collaborators` e
`external_groups`; o 500 e do lado do Zapp, nao da edge. O diagnostico so fica `ok:true` quando o
Zapp corrigir o `list`.

## Peca 3 — a fila do cron (regras da v45)

Constantes em `supabase/functions/zapp-mensagens/index.ts`: `LIMITE_NOTIFICACOES = 3`,
`JANELA_DAS_NOTIFICACOES_HORAS = 24 * 7`, `INTERVALO_REPETICAO_MINUTOS = 60`,
`TENTATIVAS_ANTES_DE_ESGOTAR = 3`, `AVISOS_POR_DESTINATARIO = 3`.

- `enviado` e o unico status que encerra o aviso.
- **Novas na frente das repetidas**: aviso que nunca chegou ao Zapp nao espera fila antiga.
- **Repeticao**: so volta aviso com status fora de `sem_destino`, `telefone_ausente` e
  `email_ausente`, com `saiu_do_servidor !== false` e cuja ultima tentativa (`updated_at` ou
  `created_at`) tenha mais de 60 min.
- `falhou` com `saiu_do_servidor = false` **nao volta a fila**: e falha que nem chegou ao canal,
  o cadastro nao muda sozinho e a correcao chega como aviso novo.
- Teto de 3 avisos em `falhou` por destino; do quarto em diante o aviso fica fora da fila.
- `notificarPendentes`: aviso tentado nos ultimos 60 min conta em `emEspera` sem ocupar vaga;
  notificacao sem perfil (usuario apagado) e descartada de uma vez.
- Janela do cron: 7 dias.

**Estado medido em 21/12/2026** no banco do Gifts: na janela de 7 dias ha 7 notificacoes
(6 "Pesquisa de engajamento" de 11:00 UTC e 1 aviso de digest de seguranca (semana 2026-W52) de 13:00 UTC).
Em `zapp_mensagens`:

| status | linhas | quando | observacao |
|---|---|---|---|
| `enviado` | 2 | 11:05 e 13:05 UTC | `saiu_do_servidor=true`, entregues pelo grupo de teste |
| `falhou` | 5 | 11:00 a 11:05 UTC | `saiu_do_servidor=false`, erro `Zapp nao cadastrou o colaborador (HTTP 400): action desconhecida: upsert_collaborator.` |

As 5 falhas sao da versao anterior a #950 (a porta nao conhece `upsert_collaborator`). Pela regra
acima elas nao voltam a fila, por isso o cron responde `tentadas:0` — nao ha aviso novo nem
repetivel. Elas tambem nao viram `sem_destino`; ficam visiveis na tabela com o erro.

## Peca 4 — o destino (v45, sem `upsert_collaborator`)

A edge nao cadastra mais ninguem no Zapp. O destino e decidido nesta ordem:

1. **Quem tem perfil** (`notifications.user_id`): procura o cadastro do Departamento Pessoal em
   `colaboradores_sem_conta` pelo e-mail do perfil. Se o cadastro estiver ativo:
   - com telefone no cadastro e sem `opt_out_grupo` -> individual pelo `collaborator_id` (o id do
     cadastro do DP);
   - sem telefone -> **grupo do departamento** do cadastro (ou grupo do proprio colaborador), se
     ativo no Zapp; a linha em `zapp_mensagens` e gravada como `canal: grupo`, `destino: <JID>`,
     `grupo_id` (o CHECK `zapp_mensagens_destino_coerente` recusa JID em linha `contato`, por isso
     os tres campos mudam juntos);
   - sem grupo -> individual pelo e-mail do perfil (`recipients: [{ email }]`);
   - sem nada disso -> `sem_destino` sem chamar o Zapp.
2. **Quem nao tem conta** (`colaborador_sem_conta_id`): mesma ordem — telefone do cadastro ->
   individual pelo `collaborator_id`; sem telefone -> grupo do departamento (se nao houver
   `opt_out_grupo`); sem grupo -> e-mail do cadastro; sem nada -> `sem_destino`.
3. **Recusa do destinatario individual** (`recusaDeDestinatario`) com grupo de fallback disponivel:
   a edge tenta o grupo na mesma hora; a linha so vira `falhou` se o grupo tambem recusar.
4. Telefone de `profiles.phone` nunca e usado: ele nao esta no espelho do Zapp e volta
   `telefone_nao_aceito`.

## Os bloqueios que restam (medidos em 21 e 22/12/2026)

1. **Espelho do Zapp sem telefone.** `external_collaborators` do projeto `promo_gifts`: 8 linhas,
   **todas com `phone_e164` e `wa_jid` nulos**. O individual so existe com o espelho preenchido
   pelo DP. Enquanto isso, a entrega possivel e pelo grupo do departamento.
2. **`action:"list"` da porta devolve 500**, o que mantem `diagnosticar` em `ok:false` (Peca 2).
   Causa medida em 22/12/2026: o Zapp em producao **nao tem `dp_colaborador_id`** em
   `external_collaborators`. `listIdentities` seleciona essa coluna, o PostgREST responde
   `42703 column external_collaborators.dp_colaborador_id does not exist` e a porta transforma em
   500. A coluna nasce na migration `20261219160300_eventos_inbox_colaborador.sql` do Zapp, que
   **nao esta aplicada em producao**; `evento_inbox` esta vazia. Ate a migration ser aplicada,
   `resolveCollaborators` tambem nao acha ninguem (consulta por `dp_colaborador_id`), entao o
   individual por id do cadastro volta `colaborador_desconhecido` e o aviso cai no grupo de
   fallback.
3. **2 dos 8 departamentos sem grupo de trabalho ativo** no Gifts (`zapp_grupos_trabalho`):
   Comercial, Marketing, Operacoes, Tecnologia, **Financeiro** e **Recursos Humanos** tem grupo;
   **Administrativo e Producao nao tem**, e nao existe grupo com esse nome no WhatsApp conectado
   (221 grupos lidos em `whatsapp_groups` do Zapp). Sao 4 dos 12 colaboradores de
   `colaboradores_sem_conta` sem destino nenhum.

### Grupos cadastrados em 22/12/2026

| Departamento | `group_key` | JID | Como foi conferido |
| --- | --- | --- | --- |
| Financeiro | `financeiro` | `120363042207660099@g.us` | `whatsapp_groups` do Zapp: "Financeiro Sao Paulo", 4 membros |
| Recursos Humanos | `rh` | `120363242759173976@g.us` | `whatsapp_groups` do Zapp: "RECURSOS HUMANOS - SAO PAULO", **1 membro** |

Os dois JIDs foram gravados nos dois lados: em `external_groups` do Zapp (projeto `promo_gifts`),
com o mesmo `wa_jid`, e em `zapp_grupos_trabalho`, ligados ao `departamento_id` certo. O grupo de
RH tem 1 membro: conferir se os colaboradores de RH estao nele antes de contar com esse destino.

## O que destrava a entrega

1. Os grupos de **Administrativo** e **Producao**: hoje nao existe nenhum grupo com esse nome no
   WhatsApp conectado. Precisa o dono criar o grupo (ou dizer qual dos 221 grupos existentes e o
   certo) e informar o JID; depois o cadastro em `external_groups` + `zapp_grupos_trabalho` e
   imediato e o aviso sai pelo grupo.
2. **Zapp**: aplicar `20261219160300_eventos_inbox_colaborador.sql` (colunas `dp_colaborador_id`,
   `source` e `synced_at`) e republicar `external-send-message`. Isso conserta o `list`
   (`diagnosticar` volta a `ok:true`) e habilita o individual por id do cadastro.
3. Telefones dos colaboradores no espelho do Zapp (`sync_collaborators`, dono: Departamento
   Pessoal), para o envio individual.
4. Conferir com `alcance_dos_colaboradores`, `mensagens_do_zapp_por_erro` e as respostas do cron:
   o esperado e aviso novo sair pelo grupo do departamento (`canal=grupo`, `status=enviado`) e
   `diagnosticar` passa a `ok:true` quando o `list` do Zapp voltar.
