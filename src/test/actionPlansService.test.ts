import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  actionPlansService,
  ITEM_STATUS_LABEL,
  PLAN_STATUS_LABEL,
  PRIORITY_CLASS,
  PRIORITY_LABEL,
} from "@/services/actionPlansService";

type Chamada = { op: string; args: unknown[]; tabela: string };
type Resposta = { data: unknown; error: unknown };

const db = vi.hoisted(() => {
  const state = { porTabela: new Map<string, Resposta>(), calls: [] as Chamada[] };
  const resposta = (t: string) => state.porTabela.get(t) ?? { data: [], error: null };
  type Construtor = { [op: string]: unknown };
  const builder = (tabela: string): Construtor => {
    const b: Construtor = {};
    for (const op of ["select", "eq", "order", "update", "insert", "returns"]) {
      b[op] = (...a: unknown[]) => {
        state.calls.push({ op, args: a, tabela });
        return b;
      };
    }
    b.then = (ok: (r: Resposta) => unknown, err: (e: unknown) => unknown) =>
      Promise.resolve(resposta(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    definir: (t: string, r: Resposta) => state.porTabela.set(t, r),
    usuario: { id: "u-1" } as { id: string } | null,
  };
});

/** Primeira chamada registrada para a operacao (e tabela, quando informada). */
const chamada = (op: string, tabela?: string): Chamada => {
  const achada = db.state.calls.find((c: Chamada) => c.op === op && (!tabela || c.tabela === tabela));
  if (!achada) throw new Error(`chamada ${op} nao registrada`);
  return achada;
};

const espiao = vi.hoisted(() => ({ error: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: db.from,
    auth: {
      getUser: () =>
        Promise.resolve({
          data: { user: db.usuario },
          error: db.usuario ? null : { message: "sessão ausente" },
        }),
    },
  },
}));
vi.mock("@/services/loggingService", () => ({ logger: { error: espiao.error } }));

beforeEach(() => {
  db.state.porTabela.clear();
  db.state.calls.length = 0;
  db.usuario = { id: "u-1" };
  espiao.error.mockClear();
});

describe("actionPlansService.list", () => {
  it("ordena do mais recente e não filtra quando o status é 'all'", async () => {
    db.definir("action_plans", { data: [{ id: "p1" }], error: null });

    const r = await actionPlansService.list("all");

    expect(r).toEqual([{ id: "p1" }]);
    const orders = db.state.calls.filter((c: Chamada) => c.op === "order");
    expect(orders[0].args[0]).toBe("created_at");
    expect(db.state.calls.filter((c: Chamada) => c.op === "eq")).toHaveLength(0);
  });

  it("sem argumento também não filtra", async () => {
    await actionPlansService.list();

    expect(db.state.calls.filter((c: Chamada) => c.op === "eq")).toHaveLength(0);
  });

  it("filtra pelo status informado", async () => {
    db.definir("action_plans", { data: [], error: null });

    await actionPlansService.list("active");

    expect(db.state.calls.filter((c: Chamada) => c.op === "eq").map((c: Chamada) => c.args)).toEqual([["status", "active"]]);
  });

  it("devolve lista vazia quando a resposta é nula", async () => {
    db.definir("action_plans", { data: null, error: null });

    await expect(actionPlansService.list()).resolves.toEqual([]);
  });

  it("registra no log e relança o erro do banco", async () => {
    db.definir("action_plans", { data: null, error: { message: "rls" } });

    await expect(actionPlansService.list()).rejects.toEqual({ message: "rls" });
    expect(espiao.error).toHaveBeenCalledWith("Falha ao listar planos de ação", "rls");
  });
});

describe("actionPlansService.listItems", () => {
  it("filtra pelo plano e ordena por order_index", async () => {
    db.definir("action_plan_items", { data: [{ id: "i1" }], error: null });

    const r = await actionPlansService.listItems("p1");

    expect(r).toEqual([{ id: "i1" }]);
    expect(db.state.calls.filter((c: Chamada) => c.op === "eq").map((c: Chamada) => c.args)).toEqual([["plan_id", "p1"]]);
    expect(db.state.calls.filter((c: Chamada) => c.op === "order").map((c: Chamada) => c.args)).toEqual([
      ["order_index", { ascending: true }],
    ]);
  });

  it("devolve vazio quando não há ações", async () => {
    db.definir("action_plan_items", { data: null, error: null });

    await expect(actionPlansService.listItems("p1")).resolves.toEqual([]);
  });

  it("relança erro do banco", async () => {
    db.definir("action_plan_items", { data: null, error: { message: "boom" } });

    await expect(actionPlansService.listItems("p1")).rejects.toEqual({ message: "boom" });
    expect(espiao.error).toHaveBeenCalledWith("Falha ao carregar ações do plano", "boom");
  });
});

describe("actionPlansService.updateItemStatus", () => {
  beforeEach(() => {
    db.definir("action_plan_items", { data: null, error: null });
  });

  it("concluir leva progresso a 100 e grava completed_at", async () => {
    await actionPlansService.updateItemStatus("i1", "completed");

    const payload = chamada("update").args[0] as Record<string, unknown>;
    expect(payload.status).toBe("completed");
    expect(payload.progress_percent).toBe(100);
    expect(typeof payload.completed_at).toBe("string");
  });

  it("em andamento leva progresso a 50 e limpa completed_at", async () => {
    await actionPlansService.updateItemStatus("i1", "in_progress");

    const payload = chamada("update").args[0] as Record<string, unknown>;
    expect(payload.progress_percent).toBe(50);
    expect(payload.completed_at).toBeNull();
  });

  it.each(["pending", "cancelled", "blocked"] as const)("%s leva progresso a 0", async (status) => {
    await actionPlansService.updateItemStatus("i1", status);

    const payload = chamada("update").args[0] as Record<string, unknown>;
    expect(payload.progress_percent).toBe(0);
    expect(payload.completed_at).toBeNull();
  });

  it("filtra pela ação", async () => {
    await actionPlansService.updateItemStatus("i9", "pending");

    expect(db.state.calls.filter((c: Chamada) => c.op === "eq").map((c: Chamada) => c.args)).toEqual([["id", "i9"]]);
  });

  it("relança erro do banco", async () => {
    db.definir("action_plan_items", { data: null, error: { message: "nao" } });

    await expect(actionPlansService.updateItemStatus("i1", "completed")).rejects.toEqual({ message: "nao" });
    expect(espiao.error).toHaveBeenCalledWith("Falha ao atualizar ação do plano", "nao");
  });
});

describe("actionPlansService.updatePlanStatus", () => {
  it("concluir grava completed_at", async () => {
    db.definir("action_plans", { data: null, error: null });

    await actionPlansService.updatePlanStatus("p1", "completed");

    const payload = chamada("update").args[0] as Record<string, unknown>;
    expect(payload.status).toBe("completed");
    expect(typeof payload.completed_at).toBe("string");
  });

  it("demais situações limpam completed_at", async () => {
    db.definir("action_plans", { data: null, error: null });

    await actionPlansService.updatePlanStatus("p1", "paused");

    const payload = chamada("update").args[0] as Record<string, unknown>;
    expect(payload.completed_at).toBeNull();
  });

  it("relança erro do banco", async () => {
    db.definir("action_plans", { data: null, error: { message: "travou" } });

    await expect(actionPlansService.updatePlanStatus("p1", "active")).rejects.toEqual({ message: "travou" });
    expect(espiao.error).toHaveBeenCalledWith("Falha ao atualizar plano de ação", "travou");
  });
});

describe("rótulos e classes", () => {
  it("todo status de plano tem rótulo", () => {
    expect(Object.keys(PLAN_STATUS_LABEL)).toHaveLength(5);
    expect(PLAN_STATUS_LABEL.cancelled).toBe("Cancelado");
  });

  it("todo status de ação tem rótulo", () => {
    expect(Object.keys(ITEM_STATUS_LABEL)).toHaveLength(5);
    expect(ITEM_STATUS_LABEL.blocked).toBe("Bloqueada");
  });

  it("toda prioridade tem rótulo", () => {
    expect(Object.keys(PRIORITY_LABEL)).toHaveLength(4);
    expect(PRIORITY_LABEL.critical).toBe("Crítica");
  });

  it("prioridade crítica usa a cor de erro e baixa usa a neutra", () => {
    expect(PRIORITY_CLASS.critical).toContain("destructive");
    expect(PRIORITY_CLASS.low).toContain("muted");
  });

  it("nenhuma classe usa cor literal do Tailwind", () => {
    for (const cls of Object.values(PRIORITY_CLASS)) {
      expect(cls).not.toMatch(/bg-(red|blue|green|yellow|orange)-/);
    }
  });
});

describe("progresso do plano", () => {
  it("recompoe o percentual a partir das ações e ignora as canceladas", async () => {
    db.definir("action_plan_items", {
      data: [
        { status: "completed" },
        { status: "in_progress" },
        { status: "pending" },
        { status: "cancelled" },
      ],
      error: null,
    });

    const percentual = await actionPlansService.recalcularProgresso("p1");

    // (100 + 50 + 0) / 3 = 50
    expect(percentual).toBe(50);
    const update = chamada("update", "action_plans");
    expect(update.args[0]).toEqual({ progress_percent: 50 });
  });

  it("plano sem ações fica em 0% em vez de NaN", async () => {
    db.definir("action_plan_items", { data: [], error: null });

    await expect(actionPlansService.recalcularProgresso("p1")).resolves.toBe(0);
  });

  it("altera a ação, recompoe o plano e registra o andamento", async () => {
    db.definir("action_plan_items", { data: [{ status: "completed" }], error: null });

    const percentual = await actionPlansService.alterarStatusItem("i1", "p1", "completed");

    expect(percentual).toBe(100);
    const updateItem = chamada("update", "action_plan_items").args[0] as Record<string, unknown>;
    expect(updateItem.status).toBe("completed");
    const historico = chamada("insert", "action_plan_updates");
    expect(historico.args[0]).toMatchObject({
      plan_id: "p1",
      user_id: "u-1",
      update_type: "item",
      new_value: "completed",
    });
  });

  it("registra a troca de status do plano no histórico", async () => {
    await actionPlansService.updatePlanStatus("p1", "completed");

    const historico = chamada("insert", "action_plan_updates");
    expect(historico.args[0]).toMatchObject({ update_type: "status", new_value: "completed" });
  });

  it("falha no histórico não derruba a alteração já gravada", async () => {
    db.definir("action_plan_items", { data: [{ status: "in_progress" }], error: null });
    db.definir("action_plan_updates", { data: null, error: { message: "rls" } });

    await expect(actionPlansService.alterarStatusItem("i1", "p1", "in_progress")).resolves.toBe(50);
    expect(espiao.error).toHaveBeenCalled();
  });
});

describe("histórico do plano (action_plan_updates)", () => {
  it("lê os andamentos do plano do mais recente para o mais antigo", async () => {
    db.definir("action_plan_updates", { data: [{ id: "a1" }], error: null });

    await expect(actionPlansService.listUpdates("p1")).resolves.toEqual([{ id: "a1" }]);
    const eq = chamada("eq", "action_plan_updates");
    expect(eq.args).toEqual(["plan_id", "p1"]);
    const order = chamada("order", "action_plan_updates");
    expect(order.args).toEqual(["created_at", { ascending: false }]);
  });

  it("grava o comentário com o autor da sessão", async () => {
    const r = await actionPlansService.addUpdate("p1", "  Reunião feita  ");

    expect(r).toBe(true);
    const insert = chamada("insert", "action_plan_updates");
    expect(insert.args[0]).toEqual({
      plan_id: "p1",
      user_id: "u-1",
      update_type: "comment",
      comment: "Reunião feita",
    });
  });

  it("recusa andamento vazio ou acima de 2000 caracteres", async () => {
    await expect(actionPlansService.addUpdate("p1", "   ")).rejects.toThrow("Escreva o andamento");
    await expect(actionPlansService.addUpdate("p1", "x".repeat(2001))).rejects.toThrow("2000");
    expect(db.state.calls.filter((c: Chamada) => c.op === "insert")).toHaveLength(0);
  });

  it("explica a sessão expirada em vez de gravar sem autor", async () => {
    db.usuario = null;

    await expect(actionPlansService.addUpdate("p1", "ok")).rejects.toThrow("sessão expirou");
    expect(db.state.calls.filter((c: Chamada) => c.op === "insert")).toHaveLength(0);
  });
});
