import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { rows: new Map(), rpc: new Map(), rpcArgs: [], rpcError: null };
  const builder = (table: string) => {
    const b: any = {
      select() { return b; },
      eq() { return b; },
      order() { return b; },
      limit() { return b; },
      then(onFulfilled: any) {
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
    rpc: (n: string, args: unknown) => {
      h.state.rpcArgs.push({ n, args });
      return Promise.resolve({ data: h.state.rpc.get(n) ?? null, error: h.state.rpcError });
    },
  },
}));
vi.mock("@/services/loggingService", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

const setRows = (t: string, rows: unknown[]) => h.state.rows.set(t, rows);

describe("departmentWarService.settle", () => {
  let svc: typeof import("@/services/departmentWarService").departmentWarService;
  beforeEach(async () => {
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    h.state.rpcError = null;
    svc = (await import("@/services/departmentWarService")).departmentWarService;
  });

  it("encerra a guerra e devolve o resultado do banco", async () => {
    h.state.rpc.set("settle_department_war", { success: true });

    await expect(svc.settle("w1")).resolves.toEqual({ success: true, reason: undefined });
    expect(h.state.rpcArgs[0]).toEqual({ n: "settle_department_war", args: { p_war_id: "w1" } });
  });

  it("recusa do banco vira falha com motivo legível", async () => {
    h.state.rpc.set("settle_department_war", { success: false, reason: "already_settled" });

    await expect(svc.settle("w1")).resolves.toEqual({ success: false, reason: "already_settled" });
  });

  it("resposta sem corpo não é tratada como sucesso", async () => {
    h.state.rpc.set("settle_department_war", null);

    await expect(svc.settle("w1")).resolves.toEqual({ success: false, reason: undefined });
  });

  it("erro de transporte propaga em vez de virar 'não foi possível'", async () => {
    h.state.rpcError = { message: "sem papel admin" };

    await expect(svc.settle("w1")).rejects.toBeTruthy();
  });

  it("sucesso só quando o banco devolve success === true", async () => {
    h.state.rpc.set("settle_department_war", { success: "true" });

    await expect(svc.settle("w1")).resolves.toEqual({ success: false, reason: undefined });
  });
});

describe("departmentWarService.syncHeadcount", () => {
  let svc: typeof import("@/services/departmentWarService").departmentWarService;
  beforeEach(async () => {
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    h.state.rpcError = null;
    svc = (await import("@/services/departmentWarService")).departmentWarService;
  });

  it("sincroniza o efetivo pela RPC", async () => {
    h.state.rpc.set("sync_department_war_headcount", { success: true });

    await expect(svc.syncHeadcount("w2")).resolves.toEqual({ success: true, reason: undefined });
    expect(h.state.rpcArgs[0]).toEqual({ n: "sync_department_war_headcount", args: { p_war_id: "w2" } });
  });

  it("guerra encerrada devolve o motivo", async () => {
    h.state.rpc.set("sync_department_war_headcount", { success: false, reason: "war_closed" });

    await expect(svc.syncHeadcount("w2")).resolves.toEqual({ success: false, reason: "war_closed" });
  });

  it("erro de transporte propaga", async () => {
    h.state.rpcError = { message: "falhou" };
    await expect(svc.syncHeadcount("w2")).rejects.toBeTruthy();
  });
});

describe("departmentWarService leituras", () => {
  let svc: typeof import("@/services/departmentWarService").departmentWarService;
  beforeEach(async () => {
    h.state.rows.clear();
    h.state.rpc.clear();
    h.state.rpcError = null;
    svc = (await import("@/services/departmentWarService")).departmentWarService;
  });

  it("lista vazia quando não há guerras", async () => {
    await expect(svc.list()).resolves.toEqual([]);
  });

  it("feed vazio quando não há itens", async () => {
    await expect(svc.feed("w1")).resolves.toEqual([]);
  });

  it("métricas vazias", async () => {
    await expect(svc.metrics("w1")).resolves.toEqual([]);
  });
});
