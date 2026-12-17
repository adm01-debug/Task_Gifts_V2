import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = {
    rows: new Map(),
    limit: null,
    rpc: new Map(),
    rpcArgs: [],
    deleted: [],
    error: null,
  };
  const builder = (table: string) => {
    const b: any = {
      select() { return b; },
      eq() { return b; },
      order() { return b; },
      limit(n: number) { state.limit = n; return b; },
      delete() { state.deleted.push(table); return b; },
      maybeSingle() { return Promise.resolve({ data: (state.rows.get(table) ?? [])[0] ?? null, error: state.error }); },
      then(onFulfilled: any) {
        return Promise.resolve({ data: state.rows.get(table) ?? [], error: state.error }).then(onFulfilled);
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
      return Promise.resolve({ data: h.state.rpc.get(n) ?? null, error: h.state.error });
    },
  },
}));
vi.mock("@/services/loggingService", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

const setRows = (t: string, rows: unknown[]) => h.state.rows.set(t, rows);

describe("sequenceGameService.submit", () => {
  let svc: typeof import("@/services/sequenceGameService").sequenceGameService;

  beforeEach(async () => {
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    h.state.error = null;
    svc = (await import("@/services/sequenceGameService")).sequenceGameService;
  });

  it("envia a ordem escolhida e devolve o resultado do servidor", async () => {
    h.state.rpc.set("submit_sequence_attempt", { success: true, xp_awarded: 40, coins_awarded: 10 });

    const r = await svc.submit("p1", ["a", "b", "c"], 8500);

    expect(r).toEqual({ success: true, xp_awarded: 40, coins_awarded: 10 });
    expect(h.state.rpcArgs[0].args).toMatchObject({
      p_procedure_id: "p1",
      p_order: ["a", "b", "c"],
      p_duration_ms: 8500,
    });
  });

  it("nunca envia duração negativa", async () => {
    h.state.rpc.set("submit_sequence_attempt", { success: true });

    await svc.submit("p1", ["a"], -3000);

    expect(h.state.rpcArgs[0].args.p_duration_ms).toBe(0);
  });

  it("arredonda a duração fracionária", async () => {
    h.state.rpc.set("submit_sequence_attempt", { success: true });

    await svc.submit("p1", ["a"], 1200.7);

    expect(h.state.rpcArgs[0].args.p_duration_ms).toBe(1201);
  });

  it("resposta vazia do servidor vira falha controlada", async () => {
    h.state.rpc.set("submit_sequence_attempt", null);

    await expect(svc.submit("p1", ["a"], 100)).resolves.toEqual({ success: false });
  });

  it("propaga o erro do servidor", async () => {
    h.state.error = { message: "sem permissão" };

    await expect(svc.submit("p1", ["a"], 100)).rejects.toBeTruthy();
  });
});

describe("sequenceGameService.history", () => {
  let svc: typeof import("@/services/sequenceGameService").sequenceGameService;

  beforeEach(async () => {
    h.state.rows.clear();
    h.state.limit = null;
    h.state.error = null;
    svc = (await import("@/services/sequenceGameService")).sequenceGameService;
  });

  it("devolve lista vazia quando não há tentativas", async () => {
    await expect(svc.history()).resolves.toEqual([]);
  });

  it("limita no máximo 50 tentativas", async () => {
    await svc.history(500);
    expect(h.state.limit).toBe(50);
  });

  it("nunca pede menos de uma tentativa", async () => {
    await svc.history(0);
    expect(h.state.limit).toBe(1);
  });

  it("propaga erro de leitura", async () => {
    h.state.error = { message: "fora do ar" };
    await expect(svc.history()).rejects.toBeTruthy();
  });
});

describe("sequenceGameService (autoria)", () => {
  let svc: typeof import("@/services/sequenceGameService").sequenceProcedureAdminService;

  beforeEach(async () => {
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    h.state.deleted.length = 0;
    h.state.error = null;
    svc = (await import("@/services/sequenceGameService")).sequenceProcedureAdminService;
  });

  it("salva procedimento com etapas em uma única chamada", async () => {
    h.state.rpc.set("save_sequence_procedure", { success: true, procedure_id: "p9", inserted: 2 });

    const r = await svc.save({
      procedureId: null,
      title: "Abertura de caixa",
      description: null,
      departmentId: null,
      isActive: true,
      steps: [{ label: "Conferir troco" }, { label: "Ligar PDV" }],
    });

    expect(r).toMatchObject({ success: true, procedure_id: "p9" });
    expect(h.state.rpcArgs).toHaveLength(1);
    expect(h.state.rpcArgs[0].args.p_procedure_id).toBeNull();
    expect(h.state.rpcArgs[0].args.p_steps).toHaveLength(2);
  });

  it("resposta vazia ao salvar vira falha controlada", async () => {
    await expect(
      svc.save({ procedureId: null, title: "x", description: null, departmentId: null, isActive: true, steps: [] }),
    ).resolves.toEqual({ success: false });
  });

  it("recusa do servidor ao salvar propaga", async () => {
    h.state.error = { message: "sem papel admin" };
    await expect(
      svc.save({ procedureId: null, title: "x", description: null, departmentId: null, isActive: true, steps: [] }),
    ).rejects.toBeTruthy();
  });

  it("exclui o procedimento pelo id", async () => {
    await svc.remove("p1");
    expect(h.state.deleted).toEqual(["sequence_procedures"]);
  });

  it("limita a janela do relatório entre 1 e 365 dias", async () => {
    h.state.rpc.set("get_sequence_procedure_stats", null);

    await svc.stats("p1", 9999);
    expect(h.state.rpcArgs[0].args.p_days).toBe(365);

    await svc.stats("p1", 0);
    expect(h.state.rpcArgs[1].args.p_days).toBe(1);
  });
});
