import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  actionPlansService,
  ITEM_STATUS_LABEL,
  PLAN_STATUS_LABEL,
  PRIORITY_CLASS,
  PRIORITY_LABEL,
} from "@/services/actionPlansService";

const db = vi.hoisted(() => {
  const state: any = { porTabela: new Map<string, any>(), calls: [] as any[] };
  const resposta = (t: string) => state.porTabela.get(t) ?? { data: [], error: null };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "order", "update", "returns"]) {
      b[op] = (...a: any[]) => {
        state.calls.push({ op, args: a, tabela });
        return b;
      };
    }
    b.then = (ok: any, err: any) => Promise.resolve(resposta(tabela)).then(ok, err);
    return b;
  };
  return { state, from: (t: string) => builder(t), definir: (t: string, r: any) => state.porTabela.set(t, r) };
});

const espiao = vi.hoisted(() => ({ error: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));
vi.mock("@/services/loggingService", () => ({ logger: { error: espiao.error } }));

beforeEach(() => {
  db.state.porTabela.clear();
  db.state.calls.length = 0;
  espiao.error.mockClear();
});

describe("actionPlansService.list", () => {
  it("ordena do mais recente e não filtra quando o status é 'all'", async () => {
    db.definir("action_plans", { data: [{ id: "p1" }], error: null });

    const r = await actionPlansService.list("all");

    expect(r).toEqual([{ id: "p1" }]);
    const orders = db.state.calls.filter((c: any) => c.op === "order");
    expect(orders[0].args[0]).toBe("created_at");
    expect(db.state.calls.filter((c: any) => c.op === "eq")).toHaveLength(0);
  });

  it("sem argumento também não filtra", async () => {
    await actionPlansService.list();

    expect(db.state.calls.filter((c: any) => c.op === "eq")).toHaveLength(0);
  });

  it("filtra pelo status informado", async () => {
    db.definir("action_plans", { data: [], error: null });

    await actionPlansService.list("active");

    expect(db.state.calls.filter((c: any) => c.op === "eq").map((c: any) => c.args)).toEqual([["status", "active"]]);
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
    expect(db.state.calls.filter((c: any) => c.op === "eq").map((c: any) => c.args)).toEqual([["plan_id", "p1"]]);
    expect(db.state.calls.filter((c: any) => c.op === "order").map((c: any) => c.args)).toEqual([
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

    const payload = db.state.calls.find((c: any) => c.op === "update").args[0];
    expect(payload.status).toBe("completed");
    expect(payload.progress_percent).toBe(100);
    expect(typeof payload.completed_at).toBe("string");
  });

  it("em andamento leva progresso a 50 e limpa completed_at", async () => {
    await actionPlansService.updateItemStatus("i1", "in_progress");

    const payload = db.state.calls.find((c: any) => c.op === "update").args[0];
    expect(payload.progress_percent).toBe(50);
    expect(payload.completed_at).toBeNull();
  });

  it.each(["pending", "cancelled", "blocked"] as const)("%s leva progresso a 0", async (status) => {
    await actionPlansService.updateItemStatus("i1", status);

    const payload = db.state.calls.find((c: any) => c.op === "update").args[0];
    expect(payload.progress_percent).toBe(0);
    expect(payload.completed_at).toBeNull();
  });

  it("filtra pela ação", async () => {
    await actionPlansService.updateItemStatus("i9", "pending");

    expect(db.state.calls.filter((c: any) => c.op === "eq").map((c: any) => c.args)).toEqual([["id", "i9"]]);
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

    const payload = db.state.calls.find((c: any) => c.op === "update").args[0];
    expect(payload.status).toBe("completed");
    expect(typeof payload.completed_at).toBe("string");
  });

  it("demais situações limpam completed_at", async () => {
    db.definir("action_plans", { data: null, error: null });

    await actionPlansService.updatePlanStatus("p1", "paused");

    const payload = db.state.calls.find((c: any) => c.op === "update").args[0];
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
