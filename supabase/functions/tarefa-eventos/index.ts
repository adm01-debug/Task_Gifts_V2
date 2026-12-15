/**
 * tarefa-eventos - porta de entrada dos eventos `tarefa.*` do kit promo-tarefas.
 *
 * Contrato (DD-88, anexo TAREFAS-KANBAN-CALENDARIO.md): o Task Gifts NAO cria
 * tarefa; ele pontua a conclusao. O sistema dono da tarefa (kit/Zapp) publica
 * `tarefa.criada`, `tarefa.concluida`, `tarefa.cancelada` e `tarefa.reaberta`;
 * esta edge traduz cada um para a regra de negocio no banco:
 *
 *   tarefa.criada    -> registrar_tarefa_externa   (abre a linha, nao pontua)
 *   tarefa.concluida -> complete_external_task     (pontua; atraso perde por dia)
 *   tarefa.cancelada -> reabrir_tarefa_externa     (desfaz e libera o evento)
 *   tarefa.reaberta  -> reabrir_tarefa_externa     (desfaz e libera o evento)
 *
 * `tarefa.atrasada` nao pontua nada: o atraso e medido no instante da entrega,
 * que e quando o fato econômico acontece. Recebe 202 e so registra.
 *
 * Autenticacao: `x-internal-secret` (quem chama e servidor) ou sessao de
 * admin/manager (reprocesso manual pelo painel). O segredo nunca vai ao front.
 *
 * Idempotencia: a trava e do banco (`external_tasks` UNIQUE por
 * sistema+id e `economy_grants` por evento). Reentrega do mesmo evento nao paga
 * duas vezes.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders, errorResponse, verifyUser } from "../_shared/security.ts";

const EVENTOS_SUPORTADOS = [
  "tarefa.criada",
  "tarefa.concluida",
  "tarefa.cancelada",
  "tarefa.reaberta",
  "tarefa.atrasada",
] as const;

type EventoKit = (typeof EVENTOS_SUPORTADOS)[number];

export interface EventoTarefa {
  event: EventoKit;
  /** Sistema dono da tarefa (`promo_tarefas`, `zapp`, ...). */
  system: string;
  /** Id da tarefa no sistema dono. */
  task_id: string;
  title?: string;
  description?: string | null;
  /** E-mail do colaborador; o banco resolve para `profiles`. */
  assignee_email?: string | null;
  /** Id do colaborador no Departamento Pessoal; resolvido por e-mail quando vier junto. */
  assignee_user_id?: string | null;
  deadline_at?: string | null;
  xp_reward?: number | null;
  coin_reward?: number | null;
  /** `on_time` | `late` | `rework` | `rejected` (opcional em tarefa.concluida). */
  outcome?: string | null;
  metadata?: Record<string, unknown> | null;
}

export function validarEvento(corpo: Partial<EventoTarefa>): string | null {
  if (!corpo || typeof corpo !== "object") return "corpo ausente";
  if (!EVENTOS_SUPORTADOS.includes(corpo.event as EventoKit)) {
    return `evento desconhecido: ${String(corpo.event)}`;
  }
  if (!corpo.system || typeof corpo.system !== "string") return "system obrigatorio";
  if (!corpo.task_id || typeof corpo.task_id !== "string") return "task_id obrigatorio";
  if (corpo.event === "tarefa.criada" && !corpo.title) return "title obrigatorio em tarefa.criada";
  return null;
}

/** Status economico a partir do evento + resultado declarado pelo dono. */
export function statusDaConclusao(corpo: Partial<EventoTarefa>): string {
  const declarado = (corpo.outcome ?? "").toLowerCase();
  if (["on_time", "late", "rework", "rejected"].includes(declarado)) return declarado;
  if (corpo.deadline_at) {
    const prazo = Date.parse(corpo.deadline_at);
    if (!Number.isNaN(prazo) && Date.now() > prazo) return "late";
  }
  return "on_time";
}

export function autorizaSegredo(req: Request, segredo: string | undefined): boolean {
  if (!segredo) return false;
  const enviado = req.headers.get("x-internal-secret") ?? "";
  // Comparacao de tamanho constante para nao vazar o segredo por tempo.
  if (enviado.length !== segredo.length) return false;
  let diferente = 0;
  for (let i = 0; i < segredo.length; i++) {
    diferente |= segredo.charCodeAt(i) ^ segredo[i].charCodeAt(i);
  }
  return diferente === 0;
}

export interface Deps {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
  verificarUsuario: (req: Request) => Promise<{ id: string }>;
  ehGestor: (userId: string) => Promise<boolean>;
  segredo: string | undefined;
}

export function criarHandler(deps: Deps) {
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "use POST" }), {
        status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 1. Quem chama: servidor (segredo) ou gestor autenticado.
    let origem: "servidor" | "painel";
    if (autorizaSegredo(req, deps.segredo)) {
      origem = "servidor";
    } else {
      try {
        const usuario = await deps.verificarUsuario(req);
        if (!(await deps.ehGestor(usuario.id))) {
          return new Response(JSON.stringify({ error: "sem permissao" }), {
            status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        origem = "painel";
      } catch {
        return new Response(JSON.stringify({ error: "nao autenticado" }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    let corpo: Partial<EventoTarefa>;
    try {
      corpo = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "json invalido" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const problema = validarEvento(corpo);
    if (problema) {
      return new Response(JSON.stringify({ error: problema }), {
        status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    try {
      const sistema = corpo.system as string;
      const tarefa = corpo.task_id as string;
      const metadata = corpo.metadata ?? {};

      switch (corpo.event) {
        case "tarefa.criada": {
          const { data, error } = await deps.rpc("registrar_tarefa_externa", {
            p_external_system: sistema,
            p_external_id: tarefa,
            p_title: corpo.title,
            p_user_id: corpo.assignee_user_id ?? null,
            p_user_email: corpo.assignee_email ?? null,
            p_deadline_at: corpo.deadline_at ?? null,
            p_description: corpo.description ?? null,
            p_xp_reward: corpo.xp_reward ?? 50,
            p_coin_reward: corpo.coin_reward ?? 25,
            p_metadata: metadata,
          });
          if (error) return falha(error.message);
          return ok({ event: corpo.event, origem, external_task_id: data });
        }

        case "tarefa.concluida": {
          const status = statusDaConclusao(corpo);
          const { data, error } = await deps.rpc("complete_external_task", {
            p_external_system: sistema,
            p_external_id: tarefa,
            p_status: status,
            p_metadata: metadata,
          });
          if (error) return falha(error.message);
          const resultado = (data ?? {}) as Record<string, unknown>;
          // Evento pontuado mas tarefa fora do sistema (nunca chegou tarefa.criada)
          // nao pode sumir em silencio: registra sem credito.
          return ok({ event: corpo.event, origem, status, ...resultado });
        }

        case "tarefa.reaberta":
        case "tarefa.cancelada": {
          const { data, error } = await deps.rpc("reabrir_tarefa_externa", {
            p_external_system: sistema,
            p_external_id: tarefa,
          });
          if (error) return falha(error.message);
          return ok({ event: corpo.event, origem, ...(data as Record<string, unknown> ?? {}) });
        }

        case "tarefa.atrasada": {
          // Nao ha o que pontuar no aviso de atraso: a perda e aplicada na
          // entrega, por dia de atraso. 202 para o dono nao repetir.
          return new Response(
            JSON.stringify({ event: corpo.event, origem, ignored: true, motivo: "medido na entrega" }),
            { status: 202, headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }

        default:
          return new Response(JSON.stringify({ error: "evento nao tratado" }), {
            status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
      }
    } catch (erro) {
      return errorResponse(erro);
    }
  };
}

function ok(corpo: Record<string, unknown>): Response {
  return new Response(JSON.stringify({ success: true, ...corpo }), {
    status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function falha(mensagem: string): Response {
  return new Response(JSON.stringify({ success: false, error: mensagem }), {
    status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

if (import.meta.main) {
  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(url, serviceKey);

  serve(criarHandler({
    segredo: Deno.env.get("TAREFA_EVENTOS_SECRET"),
    rpc: async (fn, args) => supabase.rpc(fn, args),
    verificarUsuario: async (req) => await verifyUser(req),
    ehGestor: async (userId) => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .in("role", ["admin", "manager"])
        .limit(1);
      return (data ?? []).length > 0;
    },
  }));
}