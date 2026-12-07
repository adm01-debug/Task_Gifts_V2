import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { rows: new Map(), updates: [], filters: [], error: null };
  const builder = (table: string) => {
    const b: any = {
      select() { return b; },
      eq(col: string, val: unknown) { state.filters.push({ table, col, val }); return b; },
      order() { return b; },
      update(row: any) { state.updates.push({ table, row }); return b; },
      returns() { return Promise.resolve({ data: state.rows.get(table) ?? [], error: state.error }); },
      then(onFulfilled: any) {
        return Promise.resolve({ data: null, error: state.error }).then(onFulfilled);
      },
    };
    return b;
  };
  return { state, builder };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (t: string) => h.builder(t) } }));
vi.mock("@/services/loggingService", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

describe("actionPlansService", () => {
  let svc: typeof import("@/services/actionPlansService").actionPlansService;
  beforeEach(async () => {
    h.state.rows.clear();
    h.state.updates.length = 0;
    h.state.filters.length = 0;
    h.state.error = null;
    svc = (await import("@/services/actionPlansService")).actionPlansService;
  });

  it("lista vazia quando não há planos", async () => {
    await expect(svc.list()).resolves.toEqual([]);
  });

  it("'todos' não filtra por situação", async () => {
    await svc.list("all");
    expect(h.state.filters).toHaveLength(0);
  });

  it("filtra pela situação pedida", async () => {
    await svc.list("active");
    expect(h.state.filters[0]).toMatchObject({ table: "action_plans", col: "status", val: "active" });
  });

  it("lista as ações de um plano", async () => {
    await svc.listItems("p1");
    expect(h.state.filters[0]).toMatchObject({ table: "action_plan_items", col: "plan_id", val: "p1" });
  });

  it("ação concluída vai a 100% e recebe data de conclusão", async () => {
    await svc.updateItemStatus("i1", "completed");

    expect(h.state.updates[0].row).toMatchObject({ status: "completed", progress_percent: 100 });
    expect(h.state.updates[0].row.completed_at).toBeTruthy();
  });

  it("ação em andamento fica em 50% e perde a data de conclusão", async () => {
    await svc.updateItemStatus("i1", "in_progress");

    expect(h.state.updates[0].row).toMatchObject({ status: "in_progress", progress_percent: 50, completed_at: null });
  });

  it("ação pendente volta a 0%", async () => {
    await svc.updateItemStatus("i1", "pending");

    expect(h.state.updates[0].row).toMatchObject({ status: "pending", progress_percent: 0, completed_at: null });
  });

  it("plano concluído recebe data de conclusão", async () => {
    await svc.updatePlanStatus("p1", "completed");

    expect(h.state.updates[0].row.completed_at).toBeTruthy();
    expect(h.state.filters[0]).toMatchObject({ table: "action_plans", col: "id", val: "p1" });
  });

  it("plano reaberto perde a data de conclusão", async () => {
    await svc.updatePlanStatus("p1", "active");

    expect(h.state.updates[0].row.completed_at).toBeNull();
  });

  it("erro do banco propaga em vez de sumir", async () => {
    h.state.error = { message: "sem acesso" };
    await expect(svc.list()).rejects.toBeTruthy();
    await expect(svc.updateItemStatus("i1", "completed")).rejects.toBeTruthy();
  });
});
