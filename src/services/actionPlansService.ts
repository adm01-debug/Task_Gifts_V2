import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/services/loggingService";
import type { ClimatePillar } from "@/services/climateSurveyService";

export type ActionPlanStatus = "planning" | "active" | "paused" | "completed" | "cancelled";
export type ActionItemStatus = "pending" | "in_progress" | "completed" | "cancelled" | "blocked";
export type ActionItemPriority = "low" | "medium" | "high" | "critical";

export interface ActionPlan {
  id: string;
  title: string;
  description: string | null;
  pillar: ClimatePillar | null;
  status: ActionPlanStatus;
  source: string;
  initial_score: number | null;
  target_score: number | null;
  current_score: number | null;
  progress_percent: number;
  target_date: string;
  department_id: string | null;
  root_cause_summary: string | null;
  created_at: string;
}

export interface ActionPlanItem {
  id: string;
  plan_id: string;
  what_title: string;
  what_description: string | null;
  why_reason: string | null;
  when_start: string | null;
  when_end: string | null;
  how_method: string | null;
  status: ActionItemStatus;
  priority: ActionItemPriority;
  progress_percent: number;
  order_index: number;
}

export interface ActionPlanUpdate {
  id: string;
  plan_id: string;
  user_id: string;
  update_type: string;
  old_value: string | null;
  new_value: string | null;
  comment: string | null;
  created_at: string;
}

/** Evita o parsing type-level das strings de select (custo de compilação). */
const sel = (value: string): string => value;

/** Peso de cada status no progresso do plano; cancelada não puxa o andamento para trás. */
const PESO_STATUS_ITEM: Record<ActionItemStatus, number> = {
  pending: 0,
  in_progress: 50,
  completed: 100,
  blocked: 0,
  cancelled: 0,
};

export const PLAN_STATUS_LABEL: Record<ActionPlanStatus, string> = {
  planning: "Planejamento",
  active: "Em execução",
  paused: "Pausado",
  completed: "Concluído",
  cancelled: "Cancelado",
};

export const ITEM_STATUS_LABEL: Record<ActionItemStatus, string> = {
  pending: "Pendente",
  in_progress: "Em andamento",
  completed: "Concluída",
  cancelled: "Cancelada",
  blocked: "Bloqueada",
};

export const PRIORITY_LABEL: Record<ActionItemPriority, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
  critical: "Crítica",
};

/** Classes semânticas — nunca cores hard-coded. */
export const PRIORITY_CLASS: Record<ActionItemPriority, string> = {
  low: "bg-muted text-muted-foreground border-border",
  medium: "bg-primary/10 text-primary border-primary/30",
  high: "bg-warning/15 text-warning-strong border-warning/30",
  critical: "bg-destructive/15 text-destructive border-destructive/30",
};

export const actionPlansService = {
  async list(status?: ActionPlanStatus | "all"): Promise<ActionPlan[]> {
    let query = supabase
      .from("action_plans")
      .select(
        sel(
          "id, title, description, pillar, status, source, initial_score, target_score, current_score, progress_percent, target_date, department_id, root_cause_summary, created_at",
        ),
      )
      .order("created_at", { ascending: false });

    if (status && status !== "all") {
      query = query.eq("status", status);
    }

    const { data, error } = await query.returns<ActionPlan[]>();
    if (error) {
      logger.error("Falha ao listar planos de ação", error.message);
      throw error;
    }
    return data ?? [];
  },

  async listItems(planId: string): Promise<ActionPlanItem[]> {
    const { data, error } = await supabase
      .from("action_plan_items")
      .select(
        sel(
          "id, plan_id, what_title, what_description, why_reason, when_start, when_end, how_method, status, priority, progress_percent, order_index",
        ),
      )
      .eq("plan_id", planId)
      .order("order_index", { ascending: true })
      .returns<ActionPlanItem[]>();

    if (error) {
      logger.error("Falha ao carregar ações do plano", error.message);
      throw error;
    }
    return data ?? [];
  },

  async updateItemStatus(itemId: string, status: ActionItemStatus): Promise<void> {
    const { error } = await supabase
      .from("action_plan_items")
      .update({
        status,
        progress_percent: status === "completed" ? 100 : status === "in_progress" ? 50 : 0,
        completed_at: status === "completed" ? new Date().toISOString() : null,
      })
      .eq("id", itemId);

    if (error) {
      logger.error("Falha ao atualizar ação do plano", error.message);
      throw error;
    }
  },

  async updatePlanStatus(planId: string, status: ActionPlanStatus): Promise<void> {
    const { error } = await supabase
      .from("action_plans")
      .update({
        status,
        completed_at: status === "completed" ? new Date().toISOString() : null,
      })
      .eq("id", planId);

    if (error) {
      logger.error("Falha ao atualizar plano de ação", error.message);
      throw error;
    }
    await registrarAndamento(planId, "status", null, status, null);
  },

  /**
   * Recompoe o progresso do plano a partir das acoes dele.
   *
   * `action_plans.progress_percent` era escrito a mao e nunca recalculado, entao o cabecalho do
   * plano ficava parado em 0% enquanto as acoes avancavam. Devolve o percentual gravado.
   */
  async recalcularProgresso(planId: string): Promise<number> {
    const itens = await actionPlansService.listItems(planId);
    const validos = itens.filter((item) => item.status !== "cancelled");
    const bruto =
      validos.length === 0
        ? 0
        : Math.round(
            validos.reduce((soma, item) => soma + PESO_STATUS_ITEM[item.status], 0) / validos.length,
          );
    const percentual = Math.min(100, Math.max(0, bruto));

    const { error } = await supabase
      .from("action_plans")
      .update({ progress_percent: percentual })
      .eq("id", planId);

    if (error) {
      logger.error("Falha ao recalcular o progresso do plano de ação", error.message);
      throw error;
    }
    return percentual;
  },

  /**
   * Muda a situacao de uma acao, recompoe o progresso do plano e registra o andamento.
   *
   * A alteracao da acao nao pode ser desfeita pelo registro: se ele falhar, a acao ja foi salva e
   * apenas o rastro de auditoria falta — por isso o erro do historico e reportado, nao relancado.
   */
  async alterarStatusItem(itemId: string, planId: string, status: ActionItemStatus): Promise<number> {
    await actionPlansService.updateItemStatus(itemId, status);
    const percentual = await actionPlansService.recalcularProgresso(planId);
    await registrarAndamento(planId, "item", null, status, null);
    return percentual;
  },

  async listUpdates(planId: string): Promise<ActionPlanUpdate[]> {
    const { data, error } = await supabase
      .from("action_plan_updates")
      .select(sel("id, plan_id, user_id, update_type, old_value, new_value, comment, created_at"))
      .eq("plan_id", planId)
      .order("created_at", { ascending: false })
      .returns<ActionPlanUpdate[]>();

    if (error) {
      logger.error("Falha ao carregar o histórico do plano de ação", error.message);
      throw error;
    }
    return data ?? [];
  },

  /** Registra um andamento do plano. Devolve `false` quando o banco recusou. */
  async addUpdate(
    planId: string,
    comment: string,
    updateType = "comment",
  ): Promise<boolean> {
    const texto = comment.trim();
    if (!texto) {
      throw new Error("Escreva o andamento antes de registrar.");
    }
    if (texto.length > 2000) {
      throw new Error("O andamento pode ter no máximo 2000 caracteres.");
    }

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      logger.error("Falha ao identificar quem registra o andamento", userError?.message ?? "sessão ausente");
      throw new Error("Sua sessão expirou. Entre de novo para registrar o andamento.");
    }

    const { error } = await supabase.from("action_plan_updates").insert({
      plan_id: planId,
      user_id: userData.user.id,
      update_type: updateType,
      comment: texto,
    });

    if (error) {
      logger.error("Falha ao registrar andamento do plano de ação", error.message);
      throw error;
    }
    return true;
  },
};

/**
 * Rastro de auditoria: nunca impede a alteracao que ja foi gravada.
 *
 * `action_plan_updates` so aceita `user_id = auth.uid()` e so para plano em que a pessoa e dona,
 * revisora ou admin/gestor — as mesmas regras que liberam a alteracao.
 */
async function registrarAndamento(
  planId: string,
  updateType: string,
  oldValue: string | null,
  newValue: string | null,
  comment: string | null,
): Promise<void> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData?.user) return;

  const { error } = await supabase.from("action_plan_updates").insert({
    plan_id: planId,
    user_id: userData.user.id,
    update_type: updateType,
    old_value: oldValue,
    new_value: newValue,
    comment,
  });

  if (error) {
    logger.error("Andamento do plano não registrado no histórico", error.message);
  }
}
