import { defineContract, jsonRecord, texto, uuid, z } from "./common.ts";

/**
 * Corpo: envelope do kit promo-tarefas (DD-88), o mesmo que o sistema dono
 * publica. `ids.tarefa_dono_id` identifica a tarefa no dono e e a chave do
 * efeito economico; `dados.versao_dono` da a ordem (a entrega nao garante
 * ordem, entao vale sempre o maior). `evento_id` e a chave de idempotencia:
 * reentrega do mesmo evento nao paga nem desconta duas vezes.
 *
 * Atraso vem medido pelo DONO (`atraso_horas_uteis`); este consumidor nao
 * recalcula nada com o relogio dele.
 */
export const TarefaEventoTipoSchema = z.enum([
  "tarefa.criada",
  "tarefa.concluida",
  "tarefa.cancelada",
  "tarefa.reaberta",
  "tarefa.atrasada",
]);

export const TarefaEventoIdsSchema = z.object({
  tarefa_dono_id: uuid,
  dp_colaborador_id: uuid.optional(),
}).passthrough();

const origemTarefa = z.enum(["regra", "propria", "atribuida"]).optional();

export const TarefaEventoDadosSchema = z.object({
  sistema_dono: texto(60),
  versao_dono: z.number().int().min(1),
  titulo: texto(200),
  tipo: texto(60),
  origem: origemTarefa,
  prazo: z.string().datetime({ offset: true }).optional(),
  responsavel_colaborador_id: uuid.optional(),
  atraso_horas_uteis: z.number().min(0).optional(),
  concluida_em: z.string().datetime({ offset: true }).optional(),
  regra_id: uuid.optional(),
  motivo_cancelamento: texto(500).optional(),
  status_anterior: z.enum(["done", "cancelled"]).optional(),
  reaberta_em: z.string().datetime({ offset: true }).optional(),
  dia: z.string().datetime({ offset: true }).optional(),
  dias_uteis_atraso: z.number().int().min(1).optional(),
}).passthrough();

export const TarefaEventoRequestSchema = z.object({
  evento_id: uuid,
  tipo: TarefaEventoTipoSchema,
  versao: z.number().int().min(1).optional(),
  origem: texto(60).nullable().optional(),
  ocorrido_em: z.string().datetime({ offset: true }).nullable().optional(),
  correlacao_id: texto(120).optional(),
  ids: TarefaEventoIdsSchema,
  dados: TarefaEventoDadosSchema,
}).strict();

/** Corpo 2xx: o que o banco fez com o evento. */
export const TarefaEventoResponseSchema = z.object({
  ok: z.literal(true),
  aplicado: z.boolean(),
  motivo: z.enum([
    "aplicado",
    "repetido",
    "fora_de_ordem",
    "ignorado",
    "origem_propria",
    "sem_responsavel",
    "sem_regra",
    "fora_do_limite",
  ]),
  tipo: TarefaEventoTipoSchema,
  tarefa_dono_id: uuid.optional(),
  versao_dono: z.number().int().min(1).optional(),
  versao_aplicada: z.number().int().min(1).optional(),
  external_task_id: uuid.optional(),
  user_id: uuid.nullable().optional(),
  pontuou: z.boolean().optional(),
  xp_earned: z.number().int().nonnegative().optional(),
  early_bonus: z.number().int().nonnegative().optional(),
  coins_earned: z.number().int().nonnegative().optional(),
  xp_penalty: z.number().int().nonnegative().optional(),
  late_hours: z.number().nonnegative().optional(),
  is_late: z.boolean().optional(),
  dia: z.string().optional(),
  already: z.boolean().optional(),
  desfez_pontuacao: z.boolean().optional(),
  eventos_inbox: jsonRecord.optional(),
}).passthrough();

export const tarefaEventosContract = defineContract({
  name: "tarefa-eventos",
  methods: ["POST"],
  auth: "service",
  request: TarefaEventoRequestSchema,
  response: TarefaEventoResponseSchema,
  bodyRequired: true,
});