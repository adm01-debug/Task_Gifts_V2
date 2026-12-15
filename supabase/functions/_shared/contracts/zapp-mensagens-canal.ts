import { z } from "./common.ts";
import { defineContract } from "./common.ts";

/**
 * Linha de base do canal de envio do Zapp (`external-send-message`) dentro do
 * projeto. O corpo e o da porta original: `action` + campos do modo escolhido.
 * A validação fina (destinatario, texto, midia) continua no handler da porta,
 * que responde 400 com a mensagem do campo — o mesmo contrato do repo do Zapp.
 */
export const ZappMensagensCanalRequestSchema = z.object({
  project: z.string().max(40).optional(),
  action: z.enum([
    "send",
    "sync_collaborators",
    "upsert_group",
    "list",
    "upsert_project_key",
  ]).optional(),
  audience: z.enum(["collaborator", "group", "broadcast"]).optional(),
  message: z.string().max(4096).optional(),
  media: z.object({
    url: z.string().max(2048),
    mimetype: z.string().max(120).optional(),
    fileName: z.string().max(255).optional(),
  }).optional(),
  collaborators: z.array(z.unknown()).optional(),
  groups: z.array(z.unknown()).optional(),
  group_keys: z.array(z.string().max(80)).optional(),
  request_id: z.string().max(80).optional(),
}).passthrough();

export const ZappMensagensCanalResponseSchema = z.object({
  success: z.boolean().optional(),
  results: z.array(z.unknown()).optional(),
  error: z.string().optional(),
}).passthrough();

export const zappMensagensCanalContract = defineContract({
  name: "zapp-mensagens-canal",
  methods: ["POST"],
  auth: "service", // x-cron-secret (EXTERNAL_SEND_SECRET) ou cadastro por sistema
  request: ZappMensagensCanalRequestSchema,
  response: ZappMensagensCanalResponseSchema,
  bodyRequired: true,
});
