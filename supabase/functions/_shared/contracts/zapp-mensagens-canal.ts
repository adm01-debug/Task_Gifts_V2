import { texto, z } from "./common.ts";
import { defineContract } from "./common.ts";

/**
 * Linha de base do canal de envio do Zapp (`external-send-message`) dentro do
 * projeto. O corpo e o da porta original: `action` + campos do modo escolhido.
 * A validação fina (destinatario, texto, midia) continua no handler da porta,
 * que responde 400 com a mensagem do campo — o mesmo contrato do repo do Zapp.
 */
export const ZappMensagensCanalRequestSchema = z.object({
  project: z.string().max(40).optional(),
  // Opcional de propósito: o handler assume `send` quando o campo falta
  // (`index.ts:391`, `asString(payload.action, 40) ?? "send"`) e o cabeçalho da
  // porta documenta `action?:` (`index.ts:15`). Declará-lo obrigatório fazia o
  // contrato recusar o corpo legado que a produção aceita há meses — aplicar
  // esse schema no handler teria devolvido 422 aos sistemas Promo.
  action: z.enum([
    "send",
    "sync_collaborators",
    "upsert_group",
    "list",
    "upsert_project_key",
  ]).optional(),
  audience: z.enum(["collaborator", "group", "broadcast"]).optional(),
  // O handler le `payload.text` (index.ts:512, via asString, que recusa vazio e
  // corta em 4096); nunca le `message`. Declarar `message` fazia o contrato
  // prometer um campo que o envio ignora, e quem o seguisse caia em 400.
  text: texto(4096).optional(),
  media: z.object({
    url: texto(2048),
    mimetype: z.string().max(120).optional(),
    fileName: z.string().max(255).optional(),
  }).optional(),
  // `sync_collaborators` com lista vazia ja e recusado no handler
  // (index.ts:1170, "collaborators obrigatorio"): o contrato diz o mesmo.
  collaborators: z.array(z.unknown()).min(1).optional(),
  groups: z.array(z.unknown()).optional(),
  group_keys: z.array(z.string().max(80)).optional(),
  request_id: z.string().max(80).optional(),
}).passthrough();

/**
 * Corpo de sucesso do envio (`index.ts`, `return jsonResponse({ ok, project, audience, … }, 200)`).
 * `ok: false` também sai em 200 quando o lote inteiro é duplicado — por isso ele é aceito.
 */
export const ZappMensagensCanalResponseSchema = z.object({
  ok: z.boolean(),
  project: z.string(),
  audience: z.enum(["collaborator", "group", "broadcast"]),
  delivered: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  duplicate: z.number().int().nonnegative(),
  results: z.array(z.object({
    ref: z.string().nullable(),
    status: z.enum(["sent", "failed", "duplicate", "skipped"]),
  }).passthrough()),
}).passthrough();

export const zappMensagensCanalContract = defineContract({
  name: "zapp-mensagens-canal",
  methods: ["POST"],
  auth: "service", // x-cron-secret (EXTERNAL_SEND_SECRET) ou cadastro por sistema
  request: ZappMensagensCanalRequestSchema,
  response: ZappMensagensCanalResponseSchema,
  bodyRequired: true,
});
