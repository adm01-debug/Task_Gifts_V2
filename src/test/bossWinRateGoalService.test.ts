import { beforeEach, describe, expect, it, vi } from "vitest";
import { bossWinRateGoalService } from "@/services/bossWinRateGoalService";

const h = vi.hoisted(() => {
  const state: any = { user: { id: "u1" } as any, filas: new Map<string, any[]>(), calls: [] as any[], rpcCalls: [] as any[], rpcResp: { data: null, error: null }, logs: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "is", "insert", "update", "upsert", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    getUser: () => Promise.resolve({ data: { user: state.user } }),
    rpc: (nome: string, args?: any) => { state.rpcCalls.push({ nome, args }); return Promise.resolve(state.rpcResp); },
    log: (...a: any[]) => state.logs.push(a),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from, auth: { getUser: h.getUser }, rpc: h.rpc } }));
vi.mock("@/services/loggingService", () => ({
  logger: { error: (...a: any[]) => h.log(...a), apiError: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

const linha = (over: any = {}) => ({
  id: "g1", department_id: "d1", target_pct: 80, tolerance_pp: 5, window_days: 90,
  notes: null, updated_at: "2026-01-01T00:00:00Z", ...over,
});

beforeEach(() => {
  h.state.user = { id: "u1" };
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.rpcCalls.length = 0;
  h.state.logs.length = 0;
  h.state.rpcResp = { data: null, error: null };
});

describe("bossWinRateGoalService — leitura", () => {
  it("converte a meta de porcentagem para fração", async () => {
    h.ler("boss_win_rate_goals", { data: [linha({ target_pct: 80 })], error: null });

    const r = await bossWinRateGoalService.list();

    expect(r[0].target).toBeCloseTo(0.8);
    expect(r[0].departmentId).toBe("d1");
  });

  it("aceita meta em texto vindo do banco", async () => {
    h.ler("boss_win_rate_goals", { data: [linha({ target_pct: "75", tolerance_pp: "3" })], error: null });

    const r = await bossWinRateGoalService.list();

    expect(r[0].target).toBeCloseTo(0.75);
    expect(r[0].tolerancePp).toBe(3);
  });

  it("prende valores fora da faixa", async () => {
    h.ler("boss_win_rate_goals", {
      data: [
        linha({ id: "g1", target_pct: 150, tolerance_pp: 500, window_days: 99999 }),
        linha({ id: "g2", target_pct: -10, tolerance_pp: -5, window_days: 0 }),
      ],
      error: null,
    });

    const r = await bossWinRateGoalService.list();

    expect(r[0]).toMatchObject({ target: 1, tolerancePp: 100, windowDays: 3650 });
    expect(r[1]).toMatchObject({ target: 0, tolerancePp: 0, windowDays: 1 });
  });

  it("lista vazia devolve []", async () => {
    h.ler("boss_win_rate_goals", { data: null, error: null });

    await expect(bossWinRateGoalService.list()).resolves.toEqual([]);
  });

  it("erro de leitura propaga com registro", async () => {
    h.ler("boss_win_rate_goals", { data: null, error: { message: "rls" } });

    await expect(bossWinRateGoalService.list()).rejects.toEqual({ message: "rls" });
    expect(String(h.state.logs[0][0])).toContain("rls");
  });
});

describe("bossWinRateGoalService — gravação por departamento", () => {
  it("usa upsert pelo departamento", async () => {
    h.ler("boss_win_rate_goals", { data: linha({ target_pct: 70 }), error: null });

    const r = await bossWinRateGoalService.save({ departmentId: "d1", target: 0.7 });

    const c = h.tabela("boss_win_rate_goals");
    expect(c.find((x: any) => x.op === "upsert").args[1]).toEqual({ onConflict: "department_id" });
    expect(c.find((x: any) => x.op === "upsert").args[0]).toMatchObject({ target_pct: 70, tolerance_pp: 5, window_days: 90 });
    expect(r.target).toBeCloseTo(0.7);
  });

  it("registra quem alterou", async () => {
    h.ler("boss_win_rate_goals", { data: linha(), error: null });

    await bossWinRateGoalService.save({ departmentId: "d1", target: 0.5 });

    expect(h.tabela("boss_win_rate_goals").find((x: any) => x.op === "upsert").args[0].updated_by).toBe("u1");
  });

  it("sem sessão grava autor nulo", async () => {
    h.state.user = null;
    h.ler("boss_win_rate_goals", { data: linha(), error: null });

    await bossWinRateGoalService.save({ departmentId: "d1", target: 0.5 });

    expect(h.tabela("boss_win_rate_goals").find((x: any) => x.op === "upsert").args[0].updated_by).toBeNull();
  });

  it("prende a meta e a janela fora da faixa", async () => {
    h.ler("boss_win_rate_goals", { data: linha(), error: null });

    await bossWinRateGoalService.save({ departmentId: "d1", target: 5, tolerancePp: -1, windowDays: 0 });

    const payload = h.tabela("boss_win_rate_goals").find((x: any) => x.op === "upsert").args[0];
    expect(payload).toMatchObject({ target_pct: 100, tolerance_pp: 0, window_days: 1 });
  });

  it("aceita notas e guarda null quando ausente", async () => {
    h.ler("boss_win_rate_goals", { data: linha(), error: null }, { data: linha(), error: null });

    await bossWinRateGoalService.save({ departmentId: "d1", target: 0.5, notes: "revisado" });
    await bossWinRateGoalService.save({ departmentId: "d1", target: 0.5 });

    const upserts = h.tabela("boss_win_rate_goals").filter((x: any) => x.op === "upsert");
    expect(upserts[0].args[0].notes).toBe("revisado");
    expect(upserts[1].args[0].notes).toBeNull();
  });

  it("erro do banco propaga", async () => {
    h.ler("boss_win_rate_goals", { data: null, error: { message: "conflito" } });

    await expect(bossWinRateGoalService.save({ departmentId: "d1", target: 0.5 })).rejects.toEqual({ message: "conflito" });
  });

  it("sem linha devolvida falha com mensagem clara", async () => {
    h.ler("boss_win_rate_goals", { data: null, error: null });

    await expect(bossWinRateGoalService.save({ departmentId: "d1", target: 0.5 })).rejects.toThrow("Meta não pôde ser salva");
  });
});

describe("bossWinRateGoalService — padrão global", () => {
  it("atualiza a meta global existente", async () => {
    h.ler("boss_win_rate_goals",
      { data: { id: "g0" }, error: null },
      { data: linha({ id: "g0", department_id: null }), error: null },
    );

    await bossWinRateGoalService.save({ departmentId: null, target: 0.6 });

    const c = h.tabela("boss_win_rate_goals");
    expect(c.find((x: any) => x.op === "is").args).toEqual(["department_id", null]);
    expect(c.find((x: any) => x.op === "update").args[0]).toMatchObject({ target_pct: 60 });
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["id", "g0"]);
    expect(c.some((x: any) => x.op === "insert")).toBe(false);
  });

  it("cria a meta global quando não existe", async () => {
    h.ler("boss_win_rate_goals",
      { data: null, error: null },
      { data: linha({ id: "g0", department_id: null }), error: null },
    );

    await bossWinRateGoalService.save({ departmentId: null, target: 0.6 });

    const c = h.tabela("boss_win_rate_goals");
    expect(c.some((x: any) => x.op === "insert")).toBe(true);
    expect(c.some((x: any) => x.op === "update")).toBe(false);
  });

  it("erro na atualização global propaga", async () => {
    h.ler("boss_win_rate_goals",
      { data: { id: "g0" }, error: null },
      { data: null, error: { message: "somente admin" } },
    );

    await expect(bossWinRateGoalService.save({ departmentId: null, target: 0.6 })).rejects.toEqual({ message: "somente admin" });
  });
});

describe("bossWinRateGoalService — remoção e alertas", () => {
  it("remove pelo departamento", async () => {
    h.ler("boss_win_rate_goals", { data: null, error: null });

    await expect(bossWinRateGoalService.remove("d1")).resolves.toBeUndefined();

    expect(h.tabela("boss_win_rate_goals").find((x: any) => x.op === "eq").args).toEqual(["department_id", "d1"]);
  });

  it("erro ao remover propaga com registro", async () => {
    h.ler("boss_win_rate_goals", { data: null, error: { message: "fk" } });

    await expect(bossWinRateGoalService.remove("d1")).rejects.toEqual({ message: "fk" });
    expect(String(h.state.logs[0][0])).toContain("fk");
  });

  it("dispara a varredura com a janela normalizada", async () => {
    h.state.rpcResp = { data: 4, error: null };

    const r = await bossWinRateGoalService.runCriticalAlerts(90);

    expect(h.state.rpcCalls[0]).toEqual({ nome: "run_boss_win_rate_alerts", args: { p_days: 90 } });
    expect(r).toBe(4);
  });

  it.each([
    [0, 1],
    [-10, 1],
    [99999, 3650],
    [45.9, 45],
  ])("janela %s vira %s", async (entrada, esperado) => {
    await bossWinRateGoalService.runCriticalAlerts(entrada);

    expect(h.state.rpcCalls[0].args).toEqual({ p_days: esperado });
  });

  it("sem retorno devolve 0", async () => {
    await expect(bossWinRateGoalService.runCriticalAlerts(30)).resolves.toBe(0);
  });

  it("erro na varredura propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: { message: "sem permissão" } };

    await expect(bossWinRateGoalService.runCriticalAlerts(30)).rejects.toEqual({ message: "sem permissão" });
    expect(String(h.state.logs[0][0])).toContain("sem permissão");
  });
});
