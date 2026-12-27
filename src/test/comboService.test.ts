import { beforeEach, describe, expect, it, vi } from "vitest";
import { comboService, COMBO_TIERS } from "@/services/comboService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], logs: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "insert", "gte", "order"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.maybeSingle = async () => proxima(t);
    b.single = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    log: (...a: any[]) => state.logs.push(a),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from } }));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: (...a: any[]) => h.log(...a), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));
vi.mock("@/lib/diaLocal", () => ({ diaLocal: (d?: Date) => (d ? "2026-01-01" : "2026-12-08") }));

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.logs.length = 0;
});

describe("comboService — leitura do dia", () => {
  it("filtra pelo usuário e pelo dia local", async () => {
    h.ler("user_combos", { data: { id: "c1", actions_count: 5 }, error: null });

    const r = await comboService.getTodayCombo("u1");

    expect(r?.actions_count).toBe(5);
    const eqs = h.tabela("user_combos").filter((c: any) => c.op === "eq").map((c: any) => c.args);
    expect(eqs).toEqual([["user_id", "u1"], ["combo_date", "2026-12-08"]]);
  });

  it("falha de leitura devolve null e registra o log", async () => {
    h.ler("user_combos", { data: null, error: new Error("boom") });

    await expect(comboService.getTodayCombo("u1")).resolves.toBeNull();
    expect(h.state.logs[0][0]).toBe("Error fetching combo");
  });

  it("sem combo no dia devolve null", async () => {
    h.ler("user_combos", { data: null, error: null });

    await expect(comboService.getTodayCombo("u1")).resolves.toBeNull();
  });
});

describe("comboService — criação", () => {
  it("cria o combo do dia zerado", async () => {
    h.ler("user_combos", { data: { id: "c1", actions_count: 0 }, error: null });

    await comboService.initTodayCombo("u1");

    expect(h.tabela("user_combos").find((c: any) => c.op === "insert").args[0]).toEqual({
      user_id: "u1",
      combo_date: "2026-12-08",
      actions_count: 0,
      current_multiplier: 1.0,
      max_multiplier_reached: 1.0,
      total_bonus_xp: 0,
    });
  });

  it("falha ao criar devolve null e registra o log", async () => {
    h.ler("user_combos", { data: null, error: new Error("duplicado") });

    await expect(comboService.initTodayCombo("u1")).resolves.toBeNull();
    expect(h.state.logs[0][0]).toBe("Error initializing combo");
  });
});

describe("comboService — faixas", () => {
  it.each([
    [0, 1.0, "Normal"],
    [2, 1.0, "Normal"],
    [3, 1.5, "Aquecendo"],
    [4, 1.5, "Aquecendo"],
    [5, 2.0, "Em Chamas!"],
    [7, 2.0, "Em Chamas!"],
    [8, 2.5, "Imparável!"],
    [11, 2.5, "Imparável!"],
    [12, 3.0, "LENDÁRIO!"],
    [999, 3.0, "LENDÁRIO!"],
  ])("%s ações → %s× (%s)", (acoes, multiplicador, rotulo) => {
    const tier = comboService.getComboTier(acoes);
    expect(tier.multiplier).toBe(multiplicador);
    expect(tier.label).toBe(rotulo);
  });

  it("a próxima faixa aponta para a seguinte", () => {
    expect(comboService.getNextTier(0)?.minActions).toBe(3);
    expect(comboService.getNextTier(4)?.minActions).toBe(5);
    expect(comboService.getNextTier(11)?.minActions).toBe(12);
  });

  it("no topo não existe próxima faixa", () => {
    expect(comboService.getNextTier(12)).toBeNull();
    expect(comboService.getNextTier(500)).toBeNull();
  });

  it("as faixas estão em ordem crescente e com multiplicador crescente", () => {
    for (let i = 1; i < COMBO_TIERS.length; i++) {
      expect(COMBO_TIERS[i].minActions).toBeGreaterThan(COMBO_TIERS[i - 1].minActions);
      expect(COMBO_TIERS[i].multiplier).toBeGreaterThan(COMBO_TIERS[i - 1].multiplier);
    }
  });
});

describe("comboService — histórico e ação", () => {
  it("busca a janela pedida, do mais recente ao mais antigo", async () => {
    h.ler("user_combos", { data: [{ id: "c1" }, { id: "c2" }], error: null });

    const r = await comboService.getComboHistory("u1", 30);

    expect(r).toHaveLength(2);
    const c = h.tabela("user_combos");
    expect(c.find((x: any) => x.op === "gte").args).toEqual(["combo_date", "2026-01-01"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["combo_date", { ascending: false }]);
  });

  it("falha no histórico devolve [] e registra o log", async () => {
    h.ler("user_combos", { data: null, error: new Error("boom") });

    await expect(comboService.getComboHistory("u1")).resolves.toEqual([]);
    expect(h.state.logs[0][0]).toBe("Error fetching combo history");
  });

  it("registrar ação apenas devolve o estado do dia, sem gravar", async () => {
    h.ler("user_combos", { data: { id: "c1", actions_count: 4 }, error: null });

    const r = await comboService.registerAction("u1");

    expect(r.combo?.actions_count).toBe(4);
    expect(h.tabela("user_combos").some((c: any) => c.op === "insert")).toBe(false);
  });
});
