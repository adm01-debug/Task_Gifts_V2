import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = {
    rows: new Map(),
    inserted: [],
    updated: [],
    rpc: new Map(),
    rpcCalls: [] as { n: string; args?: any }[],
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
  supabase: {
    from: (t: string) => h.builder(t),
    rpc: (n: string, args?: any) => {
      h.state.rpcCalls.push({ n, args });
      return Promise.resolve({ data: h.state.rpc.get(n) ?? null, error: null });
    },
  },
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
    h.state.rpc.clear();
    h.state.rpcCalls.length = 0;
    svc = (await import("@/services/seasonalEventsService")).seasonalEventsService;
  });

  it("delega o incremento à RPC do banco", async () => {
    h.state.rpc.set("advance_seasonal_challenge", { success: true });

    await svc.incrementProgress("u1", "c1", 2);

    expect(h.state.rpcCalls).toEqual([
      { n: "advance_seasonal_challenge", args: { p_challenge_id: "c1", p_increment: 2 } },
    ]);
  });

  it("não escreve progresso pelo cliente", async () => {
    h.state.rpc.set("advance_seasonal_challenge", { success: true });

    await svc.incrementProgress("u1", "c1", 5);

    expect(h.state.inserted).toHaveLength(0);
    expect(h.state.updated).toHaveLength(0);
  });

  it("evento fora da janela não gera erro", async () => {
    h.state.rpc.set("advance_seasonal_challenge", { success: false, reason: "event_not_active" });

    await expect(svc.incrementProgress("u1", "c1", 1)).resolves.toBeUndefined();
  });

  it("desafio inexistente vira erro legível", async () => {
    h.state.rpc.set("advance_seasonal_challenge", { success: false, reason: "challenge_not_found" });

    await expect(svc.incrementProgress("u1", "c1", 1)).rejects.toThrow(
      "Não foi possível atualizar o progresso do desafio sazonal.",
    );
  });

  it("erro do banco propaga", async () => {
    h.state.rpc.set("advance_seasonal_challenge", { success: false, reason: "db_error" });

    await expect(svc.incrementProgress("u1", "c1", 1)).rejects.toThrow();
  });
});

describe("seasonalEventsService.incrementByMetricKey", () => {
  let svc: typeof import("@/services/seasonalEventsService").seasonalEventsService;
  beforeEach(async () => {
    h.state.rows.clear();
    h.state.inserted.length = 0;
    h.state.rpcCalls.length = 0;
    svc = (await import("@/services/seasonalEventsService")).seasonalEventsService;
  });

  it("não consulta desafios quando não há evento ativo", async () => {
    await svc.incrementByMetricKey("u1", "vendas", 1);
    expect(h.state.rpcCalls).toHaveLength(0);
  });

  it("incrementa cada desafio do evento ativo", async () => {
    setRows("seasonal_events", [{ id: "e1" }]);
    setRows("seasonal_challenges", [{ id: "c1", target_value: 10 }, { id: "c2", target_value: 10 }]);
    h.state.rpc.set("advance_seasonal_challenge", { success: true });

    await svc.incrementByMetricKey("u1", "vendas", 4);

    expect(h.state.rpcCalls.map((c: any) => c.args.p_challenge_id)).toEqual(["c1", "c2"]);
    expect(h.state.rpcCalls[0].args.p_increment).toBe(4);
  });
});

describe("seasonalEventsService.claimReward", () => {
  it("devolve o crédito calculado no banco", async () => {
    const svc = (await import("@/services/seasonalEventsService")).seasonalEventsService;
    h.state.rpc.set("claim:c1", { xp: 50, coins: 20 });

    await expect(svc.claimReward("u1", "c1")).resolves.toEqual({ xp: 50, coins: 20 });
  });
});
