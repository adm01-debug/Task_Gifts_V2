import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = {
    rows: new Map(),
    inserted: [],
    updated: [],
    rpc: new Map(),
  };
  const builder = (table: string) => {
    const b: any = {
      select() { return b; },
      eq() { return b; },
      in() { return b; },
      lte() { return b; },
      gte() { return b; },
      insert(row: any) { state.inserted.push({ table, row }); b.__inserted = row; return b; },
      update(row: any) { state.updated.push({ table, row }); return b; },
      maybeSingle() { return Promise.resolve({ data: (state.rows.get(table) ?? [])[0] ?? null, error: null }); },
      single() {
        if (b.__inserted) return Promise.resolve({ data: { id: "novo", ...b.__inserted }, error: null });
        return Promise.resolve({ data: (state.rows.get(table) ?? [])[0] ?? null, error: null });
      },
      then(onFulfilled: any) {
        if (b.__inserted) return Promise.resolve({ data: null, error: null }).then(onFulfilled);
        return Promise.resolve({ data: state.rows.get(table) ?? [], error: null }).then(onFulfilled);
      },
    };
    return b;
  };
  return { state, builder };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (t: string) => h.builder(t), rpc: (n: string) => Promise.resolve({ data: h.state.rpc.get(n) ?? null, error: null }) },
}));
vi.mock("@/services/loggingService", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));
vi.mock("@/services/profilesService", () => ({
  profilesService: {
    claimSeasonalReward: (id: string) => Promise.resolve(h.state.rpc.get("claim:" + id) ?? { xp: 0, coins: 0 }),
  },
}));

const setRows = (table: string, rows: unknown[]) => h.state.rows.set(table, rows);

describe("seasonalEventsService.incrementProgress", () => {
  let svc: typeof import("@/services/seasonalEventsService").seasonalEventsService;

  beforeEach(async () => {
    h.state.rows.clear();
    h.state.inserted.length = 0;
    h.state.updated.length = 0;
    svc = (await import("@/services/seasonalEventsService")).seasonalEventsService;
  });

  it("não faz nada quando o desafio não existe", async () => {
    await svc.incrementProgress("u1", "c-inexistente", 5);
    expect(h.state.inserted).toHaveLength(0);
    expect(h.state.updated).toHaveLength(0);
  });

  it("soma ao progresso existente", async () => {
    setRows("seasonal_challenges", [{ target_value: 10 }]);
    setRows("user_seasonal_progress", [{ id: "p1", current_value: 3, completed_at: null }]);

    await svc.incrementProgress("u1", "c1", 2);

    expect(h.state.updated).toHaveLength(1);
    expect(h.state.updated[0].row.current_value).toBe(5);
    expect(h.state.updated[0].row.completed_at).toBeNull();
  });

  it("fecha a conquista ao atingir a meta", async () => {
    setRows("seasonal_challenges", [{ target_value: 10 }]);
    setRows("user_seasonal_progress", [{ id: "p1", current_value: 8, completed_at: null }]);

    await svc.incrementProgress("u1", "c1", 5);

    expect(h.state.updated[0].row.current_value).toBe(13);
    expect(h.state.updated[0].row.completed_at).toBeTruthy();
  });

  it("não reabre nem reescreve a data de conclusão já registrada", async () => {
    setRows("seasonal_challenges", [{ target_value: 10 }]);
    setRows("user_seasonal_progress", [{ id: "p1", current_value: 20, completed_at: "2026-01-01T00:00:00Z" }]);

    await svc.incrementProgress("u1", "c1", 5);

    expect(h.state.updated[0].row.completed_at).toBe("2026-01-01T00:00:00Z");
  });

  it("cria o progresso na primeira ocorrência", async () => {
    setRows("seasonal_challenges", [{ target_value: 10 }]);

    await svc.incrementProgress("u1", "c1", 2);

    expect(h.state.inserted).toHaveLength(1);
    expect(h.state.inserted[0].row).toMatchObject({ user_id: "u1", challenge_id: "c1", current_value: 2 });
  });

  it("já conclui quando o primeiro incremento atinge a meta", async () => {
    setRows("seasonal_challenges", [{ target_value: 1 }]);

    await svc.incrementProgress("u1", "c1", 1);

    expect(h.state.inserted).toHaveLength(1);
    expect(h.state.inserted[0].row.completed_at).toBeTruthy();
  });
});

describe("seasonalEventsService.incrementByMetricKey", () => {
  let svc: typeof import("@/services/seasonalEventsService").seasonalEventsService;
  beforeEach(async () => {
    h.state.rows.clear();
    h.state.inserted.length = 0;
    svc = (await import("@/services/seasonalEventsService")).seasonalEventsService;
  });

  it("não consulta desafios quando não há evento ativo", async () => {
    await svc.incrementByMetricKey("u1", "vendas", 1);
    expect(h.state.inserted).toHaveLength(0);
  });

  it("incrementa cada desafio do evento ativo", async () => {
    setRows("seasonal_events", [{ id: "e1" }]);
    setRows("seasonal_challenges", [{ id: "c1", target_value: 10 }, { id: "c2", target_value: 10 }]);

    await svc.incrementByMetricKey("u1", "vendas", 4);

    expect(h.state.inserted.map((i: any) => i.row.challenge_id)).toEqual(["c1", "c2"]);
    expect(h.state.inserted[0].row.current_value).toBe(4);
  });
});

describe("seasonalEventsService.claimReward", () => {
  it("devolve o crédito calculado no banco", async () => {
    const svc = (await import("@/services/seasonalEventsService")).seasonalEventsService;
    h.state.rpc.set("claim:c1", { xp: 50, coins: 20 });

    await expect(svc.claimReward("u1", "c1")).resolves.toEqual({ xp: 50, coins: 20 });
  });
});
