import { defineContract, jsonRecord, texto, uuid, z } from "./common.ts";

/**
 * Corpo: um evento do kit promo-tarefas (DD-88). `system` + `task_id` identificam
 * a tarefa no sistema dono; e essa dupla que da a idempotencia no banco. O
 * `deadline_at` decide o atraso quando o dono nao declara `outcome`.
 */
export const TarefaEventoRequestSchema = z.object({
  event: z.enum([
    "tarefa.criada",
    "tarefa.concluida",
    "tarefa.cancelada",
    "tarefa.reaberta",
    "tarefa.atrasada",
  ]),
  system: texto(60),
  task_id: texto(120),
  title: texto(200).optional(),
  description: texto(2000).nullable().optional(),
  assignee_email: z.string().trim().email().max(200).nullable().optional(),
  assignee_user_id: uuid.nullable().optional(),
  deadline_at: z.string().datetime({ offset: true }).nullable().optional(),
  xp_reward: z.number().int().min(0).max(10000).nullable().optional(),
  coin_reward: z.number().int().min(0).max(10000).nullable().optional(),
  outcome: z.enum(["on_time", "late", "rework", "rejected"]).nullable().optional(),
  metadata: jsonRecord.nullable().optional(),
}).strict();

/** Corpo 2xx: o resultado da regra no banco (credito, perda ou desfazer). */
export const TarefaEventoResponseSchema = z.object({
  success: z.literal(true),
  event: z.enum([
    "tarefa.criada",
    "tarefa.concluida",
    "tarefa.cancelada",
    "tarefa.reaberta",
  ]),
  origem: z.enum(["servidor", "painel"]),
  external_task_id: uuid.optional(),
  status: z.enum(["on_time", "late", "rework", "rejected"]).optional(),
  xp_earned: z.number().int().nonnegative().optional(),
  early_bonus: z.number().int().nonnegative().optional(),
  coins_earned: z.number().int().nonnegative().optional(),
  xp_penalty: z.number().int().nonnegative().optional(),
  late_days: z.number().int().nonnegative().optional(),
  already: z.boolean().optional(),
  desfez_pontuacao: z.boolean().optional(),
});

export const tarefaEventosContract = defineContract({
  name: "tarefa-eventos",
  methods: ["POST"],
  auth: "service",
  request: TarefaEventoRequestSchema,
  response: TarefaEventoResponseSchema,
  bodyRequired: true,
});