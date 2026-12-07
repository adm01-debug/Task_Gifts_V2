import { beforeEach, describe, expect, it, vi } from "vitest";

const ok = (data: unknown) => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = { rows: new Map<string, unknown>(), updates: [] as Array<{ table: string; payload: Record<string, unknown> }> };
  const builder = (table: string) => {
    const b = {
      select: () => b,
      eq: () => b,
      order: () => b,
      limit: () => b,
      update: (payload: Record<string, unknown>) => {
        state.updates.push({ table, payload });
        return b;
      },
      insert: () => b,
      maybeSingle: async () => state.rows.get(table) ?? ok(null),
      single: async () => state.rows.get(table) ?? ok(null),
      then: (resolve: (v: unknown) => unknown) => Promise.resolve(state.rows.get(table) ?? ok([])).then(resolve),
    };
    return b;
  };
  return {
    state,
    set: (t: string, r: unknown) => state.rows.set(t, r),
    reset: () => { state.rows.clear(); state.updates.length = 0; },
    from: vi.fn((t: string) => builder(t)),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: db.from,
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
  },
}));

const { goalsService } = await import("@/services/goalsService");

const progressoGravado = () => (db.state.updates.find((u) => u.table === "goals") ?? { payload: {} as Record<string, unknown> }).payload;

describe("goalsService.recalculateGoalProgress", () => {
  beforeEach(() => db.reset());

  it("média ponderada dos resultados-chave vira o percentual da meta", async () => {
    db.set("key_results", ok([
      { current_value: 50, target_value: 100, weight: 1 },   // 50%
      { current_value: 100, target_value: 100, weight: 3 },  // 100%
    ]));

    await goalsService.recalculateGoalProgress("g1");

    // (50*1 + 100*3) / 4 = 87,5 -> 88
    expect(progressoGravado()).toMatchObject({ progress_percent: 88, status: "active", completed_at: null });
  });

  it("marca a meta como concluída ao chegar a 100%", async () => {
    db.set("key_results", ok([{ current_value: 10, target_value: 10, weight: 5 }]));
    await goalsService.recalculateGoalProgress("g1");
    const p = progressoGravado();
    expect(p).toMatchObject({ progress_percent: 100, status: "completed" });
    expect(p.completed_at).toEqual(expect.any(String));
  });

  it("não passa de 100% quando o resultado-chave estoura a meta", async () => {
    db.set("key_results", ok([{ current_value: 250, target_value: 100, weight: 1 }]));
    await goalsService.recalculateGoalProgress("g1");
    expect(progressoGravado().progress_percent).toBe(100);
  });

  it("ignora a meta sem resultado-chave em vez de zerá-la", async () => {
    db.set("key_results", ok([]));
    await goalsService.recalculateGoalProgress("g1");
    expect(db.state.updates).toEqual([]);
  });

  it("não divide por zero quando todos os pesos são 0", async () => {
    db.set("key_results", ok([{ current_value: 5, target_value: 10, weight: 0 }]));
    await goalsService.recalculateGoalProgress("g1");
    expect(progressoGravado().progress_percent).toBe(0);
  });

  it("não gera NaN quando o alvo é 0", async () => {
    db.set("key_results", ok([{ current_value: 5, target_value: 0, weight: 1 }]));
    await goalsService.recalculateGoalProgress("g1");
    const p = progressoGravado().progress_percent;
    expect(Number.isNaN(p as number)).toBe(false);
  });

  it("lê os valores como número mesmo vindo como texto do banco", async () => {
    db.set("key_results", ok([{ current_value: "40", target_value: "80", weight: "2" }]));
    await goalsService.recalculateGoalProgress("g1");
    expect(progressoGravado().progress_percent).toBe(50);
  });
});