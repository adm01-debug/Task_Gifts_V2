import { defineContract, texto, uuid, z } from "./common.ts";

/**
 * Corpo: as acoes do painel e do cron. `notificar_pendentes` e acao interna
 * (so o agendamento), por isso nao ha texto/destino obrigatorios aqui — a
 * coerencia por acao e checada no handler (`enviar` sem texto e recusado).
 */
export const ZappMensagensRequestSchema = z.object({
  acao: z.enum(["enviar", "diagnosticar", "notificar_pendentes"]),
  canal: z.enum(["contato", "grupo"]).optional(),
  texto: texto(2000).optional(),
  usuario_id: uuid.optional(),
  grupo_id: uuid.optional(),
  destino: texto(60).optional(),
}).strict();

/** enviar: o handler sempre devolve status + o id da linha registrada. */
export const ZappMensagensEnvioSchema = z.object({
  status: z.enum(["enviado", "falhou", "sem_destino", "zapp_indisponivel"]),
  mensagemId: uuid.nullable(),
  destino: z.string().max(60).nullable(),
  erro: z.string().max(300).nullable(),
});

/** diagnosticar: saude da conexao do WhatsApp no Zapp. */
export const ZappMensagensDiagnosticoSchema = z.object({
  ok: z.boolean(),
  conexao: z.string().max(60),
  provedor: z.string().max(60).optional(),
  motivo: z.string().max(200).optional(),
});

/** notificar_pendentes: resumo do cron. */
export const ZappMensagensPendentesSchema = z.object({
  tentadas: z.number().int().nonnegative(),
  enviadas: z.number().int().nonnegative(),
  semDestino: z.number().int().nonnegative(),
});

export const ZappMensagensResponseSchema = z.union([
  ZappMensagensEnvioSchema,
  ZappMensagensDiagnosticoSchema,
  ZappMensagensPendentesSchema,
]);

export const zappMensagensContract = defineContract({
  name: "zapp-mensagens",
  methods: ["POST"],
  auth: "user",
  request: ZappMensagensRequestSchema,
  response: ZappMensagensResponseSchema,
  bodyRequired: true,
});