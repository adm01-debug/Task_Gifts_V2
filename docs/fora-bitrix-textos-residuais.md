# Bitrix24 nos textos da interface (fechamento do RB-190)

A migration `20261300700000_fora_bitrix24_kit_assume_tarefas.sql` (RB-190) já
substituiu o Bitrix24 no banco: tarefas passam pelo kit `promo-tarefas`
(`external_tasks` + edge `tarefa-eventos`) e mensagens pelo Zapp
(`zapp-mensagens-canal`). Nenhuma integração ativa sobrou.

O que faltava era o **texto**: runbooks e telas ainda citavam o Bitrix24 como se
ele fosse destino vivo, o que faz um operador de plantão procurar um sistema que
não existe mais. Este documento fecha essa pendência.

## O que mudou

| Arquivo | Antes | Depois |
| --- | --- | --- |
| `src/lib/runbooks.ts` | "provedores externos (Bitrix, gateways)" | "(WhatsApp via Zapp, gateways)" |
| `src/pages/SecurityRunbook.tsx` | "destinatário (Bitrix24, sistemas externos)" | "destinatário (WhatsApp via Zapp, sistemas externos)" |
| `src/pages/WebhookSubscriptionNew.tsx` | placeholder "Ex.: Bitrix24 — Produção" | placeholder "Ex.: Zapp — Produção" |
| `src/test/webhookNovaAssinaturaDescarte.test.tsx` | valor digitado `"Bitrix24"` | `"Zapp Mensagens"` |

Depois disto, `grep -rn Bitrix src/` volta vazio.

## O que **não** mudou, de propósito

- `supabase/functions/_shared/contracts/_fixtures/index.ts` — a fixture
  `bitrix_id` existe para provar que o contrato `tarefa-eventos` é `.strict()` e
  **rejeita** o campo herdado do Bitrix. É teste de proteção, não dívida.
- `supabase/functions/zapp-mensagens-canal/index.ts` — o cabeçalho explica *por
  que* a edge existe (o Bitrix24 era o transporte de mensagem e essa ponte
  morreu). É histórico, não dependência.

Regra daqui para frente: nenhuma tela, mensagem de erro ou runbook novo cita o
Bitrix24 como destino; a referência ao sistema antigo só é aceitável em
documento histórico ou teste que prove a remoção.
