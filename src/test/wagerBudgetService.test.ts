import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  wagerBudgetService,
  WAGER_BUDGET_DEFAULTS,
  clampBudget,
  clampPlayers,
} from "@/services/wagerBudgetService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], user: { id: "admin1" } as any };
  const proxima = (tabela: string) => {
    const f = state.filas.get(tabela);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "upsert"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = async () => proxima(tabela);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    auth: { getUser: () => Promise.resolve({ data: { user: state.user } }) },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

const espiao = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, auth: db.auth } }));
vi.mock("@/services/loggingService", () => ({ logger: { error: espiao.error } }));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.user = { id: "admin1" };
  espiao.error.mockReset();
});

describe("clampBudget / clampPlayers", () => {
  it.each([null, undefined, "", "abc", NaN])("devolve o padrão para %p", (valor) => {
    expect(clampBudget(valor)).toBe(WAGER_BUDGET_DEFAULTS.monthlyCoinBudget);
    expect(clampPlayers(valor)).toBe(WAGER_BUDGET_DEFAULTS.expectedPlayers);
  });

  it("trunca decimais e limita o teto e o piso", () => {
    expect(clampBudget("1234.9")).toBe(1234);
    expect(clampBudget(-50)).toBe(0);
    expect(clampBudget(99_999_999)).toBe(10_000_000);
    expect(clampPlayers(3.7)).toBe(3);
    expect(clampPlayers(-1)).toBe(0);
    expect(clampPlayers(999_999)).toBe(100_000);
  });
});

describe("wagerBudgetService — leitura", () => {
  it("get devolve os padrões quando não há linha", async () => {
    db.ler("wager_budget_settings", { data: null, error: null });

    await expect(wagerBudgetService.get()).resolves.toEqual(WAGER_BUDGET_DEFAULTS);
  });

  it("get aplica o clamp no que vem do banco", async () => {
    db.ler("wager_budget_settings", {
      data: { monthly_coin_budget: 99_999_999, expected_players: -5, updated_at: "2026-01-01" },
      error: null,
    });

    const r = await wagerBudgetService.get();

    expect(r).toEqual({ monthlyCoinBudget: 10_000_000, expectedPlayers: 0, updatedAt: "2026-01-01" });
  });

  it("get normaliza updated_at ausente para null", async () => {
    db.ler("wager_budget_settings", { data: { monthly_coin_budget: 100, expected_players: 10 }, error: null });

    const r = await wagerBudgetService.get();

    expect(r.updatedAt).toBeNull();
  });

  it("get registra e propaga erro", async () => {
    db.ler("wager_budget_settings", { data: null, error: new Error("rls") });

    await expect(wagerBudgetService.get()).rejects.toThrow("rls");
    expect(espiao.error).toHaveBeenCalledWith("wagerBudgetService.get", "rls");
  });
});

describe("wagerBudgetService — escrita", () => {
  it("save faz upsert do registro único com o autor", async () => {
    db.ler("wager_budget_settings", { data: { monthly_coin_budget: 500, expected_players: 20, updated_at: "2026-02-02" }, error: null });

    const r = await wagerBudgetService.save({ monthlyCoinBudget: 500, expectedPlayers: 20 });

    expect(r).toEqual({ monthlyCoinBudget: 500, expectedPlayers: 20, updatedAt: "2026-02-02" });
    const up = db.tabela("wager_budget_settings").find((x: any) => x.op === "upsert");
    expect(up.args[0]).toEqual({ id: true, monthly_coin_budget: 500, expected_players: 20, updated_by: "admin1" });
    expect(up.args[1]).toEqual({ onConflict: "id" });
  });

  it("save aplica o clamp antes de gravar", async () => {
    db.ler("wager_budget_settings", { data: null, error: null });

    await wagerBudgetService.save({ monthlyCoinBudget: -10, expectedPlayers: 1e9 });

    expect(db.tabela("wager_budget_settings").find((x: any) => x.op === "upsert").args[0])
      .toMatchObject({ monthly_coin_budget: 0, expected_players: 100_000 });
  });

  it("save sem sessão grava updated_by null", async () => {
    db.state.user = null;
    db.ler("wager_budget_settings", { data: null, error: null });

    await wagerBudgetService.save({ monthlyCoinBudget: 1000, expectedPlayers: 10 });

    expect(db.tabela("wager_budget_settings").find((x: any) => x.op === "upsert").args[0].updated_by).toBeNull();
  });

  it("save usa o payload local quando o upsert não devolve linha", async () => {
    db.ler("wager_budget_settings", { data: null, error: null });

    const r = await wagerBudgetService.save({ monthlyCoinBudget: 3000, expectedPlayers: 15 });

    expect(r).toEqual({ monthlyCoinBudget: 3000, expectedPlayers: 15, updatedAt: null });
  });

  it("save registra e propaga erro", async () => {
    db.ler("wager_budget_settings", { data: null, error: new Error("apenas admin") });

    await expect(wagerBudgetService.save({ monthlyCoinBudget: 1, expectedPlayers: 1 })).rejects.toThrow("apenas admin");
    expect(espiao.error).toHaveBeenCalledWith("wagerBudgetService.save", "apenas admin");
  });
});
