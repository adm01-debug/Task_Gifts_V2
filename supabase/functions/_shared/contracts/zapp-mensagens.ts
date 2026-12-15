import { defineContract, texto, uuid, z } from "./common.ts";

/**
 * Corpo: as acoes do painel e do cron. `notificar_pendentes` e acao interna
 * (so o agendamento), por isso nao ha texto/destino obrigatorios aqui — a
 * coerencia por acao e checada no handler (`enviar` sem texto e recusado).
 * `grupo_salvar`/`grupo_excluir` gravam o grupo no Zapp antes de espelhar aqui.
 */
export const ZappMensagensRequestSchema = z.object({
  acao: z.enum([
    "enviar",
    "diagnosticar",
    "notificar_pendentes",
    "grupo_salvar",
    "grupo_excluir",
  ]),
  canal: z.enum(["contato", "grupo"]).optional(),
  texto: texto(2000).optional(),
  usuario_id: uuid.optional(),
  grupo_id: uuid.optional(),
  destino: texto(60).optional(),
  nome: texto(80).optional(),
  group_key: texto(80).optional(),
  jid: texto(120).optional(),
  departamento_id: uuid.optional(),
  ativo: z.boolean().optional(),
  observacao: texto(500).nullable().optional(),
}).strict();

/** enviar: o handler sempre devolve status + o id da linha registrada. */
export const ZappMensagensEnvioSchema = z.object({
  status: z.enum(["enviado", "falhou", "sem_destino", "zapp_indisponivel"]),
  mensagemId: uuid.nullable(),
  destino: z.string().max(120).nullable(),
  erro: z.string().max(300).nullable(),
});

/** diagnosticar: catalogo e credencial do Zapp provados na mesma chamada. */
export const ZappMensagensDiagnosticoSchema = z.object({
  ok: z.boolean(),
  conexao: z.string().max(60),
  provedor: z.string().max(60).optional(),
  motivo: z.string().max(200).optional(),
  colaboradores: z.number().int().nonnegative().optional(),
  grupos: z.number().int().nonnegative().optional(),
});

/** notificar_pendentes: resumo do cron. */
export const ZappMensagensPendentesSchema = z.object({
  tentadas: z.number().int().nonnegative(),
  enviadas: z.number().int().nonnegative(),
  semDestino: z.number().int().nonnegative(),
});

/** grupo_salvar / grupo_excluir: id quando gravou, motivo quando recusou. */
export const ZappMensagensGrupoSchema = z.object({
  ok: z.boolean(),
  id: uuid.nullable(),
  erro: z.string().max(200).nullable(),
});

export const ZappMensagensResponseSchema = z.union([
  ZappMensagensEnvioSchema,
  ZappMensagensDiagnosticoSchema,
  ZappMensagensPendentesSchema,
  ZappMensagensGrupoSchema,
]);

export const zappMensagensContract = defineContract({
  name: "zapp-mensagens",
  methods: ["POST"],
  auth: "user",
  request: ZappMensagensRequestSchema,
  response: ZappMensagensResponseSchema,
  bodyRequired: true,
});
