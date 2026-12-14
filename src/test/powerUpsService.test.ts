/* eslint-disable @typescript-eslint/no-explicit-any -- dublê do cliente Supabase: os operadores do builder são encadeados dinamicamente */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { powerUpService } from "@/services/powerUpService";

const db = vi.hoisted(() => {
  const state: any = { porTabela: new Map<string, any>(), rpcs: new Map<string, any>(), calls: [] as any[] };
  const resposta = (t: string) => state.porTabela.get(t) ?? { data: [], error: null };

  const make = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "order", "limit"]) {
      b[op] = (...a: any[]) => {
        state.calls.push({ op, args: a, tabela });
        return b;
      };
    }
    b.then = (ok: any, err: any) => Promise.resolve(resposta(tabela)).then(ok, err);
    return b;
  };

  return {
    state,
    from: (t: string) => make(t),
    rpc: (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args] });
      return Promise.resolve(state.rpcs.get(nome) ?? { data: null, error: null });
    },
    definir: (t: string, r: any) => state.porTabela.set(t, r),
    definirRpc: (n: string, r: any) => state.rpcs.set(n, r),
  };
});

const espiao = vi.hoisted(() => ({ apiError: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: db.from, rpc: db.rpc },
}));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: espiao.apiError } }));

const chamadas = (tabela: string, op: string) =>
  db.state.calls.filter((c: any) => c.tabela === tabela && c.op === op).map((c: any) => c.args);

beforeEach(() => {
  db.state.porTabela.clear();
  db.state.rpcs.clear();
  db.state.calls.length = 0;
  espiao.apiError.mockClear();
});

describe("powerUpService.getCatalog", () => {
  it("so lista os ativos, em ordem, e converte o multiplicador para numero", async () => {
    db.definir("power_ups", {
      data: [{ id: "p1", slug: "turbo-tatico", multiplier: "1.25", cost_coins: 120 }],
      error: null,
    });

    const catalogo = await powerUpService.getCatalog();

    expect(catalogo).toEqual([{ id: "p1", slug: "turbo-tatico", multiplier: 1.25, cost_coins: 120 }]);
    expect(chamadas("power_ups", "eq")).toEqual([["is_active", true]]);
    expect(chamadas("power_ups", "order")).toEqual([["order_index", { ascending: true }]]);
  });

  it("erro de leitura vira excecao com log", async () => {
    db.definir("power_ups", { data: null, error: { message: "sem permissao" } });

    await expect(powerUpService.getCatalog()).rejects.toEqual({ message: "sem permissao" });
    expect(espiao.apiError).toHaveBeenCalledWith(
      "Failed to load power-up catalog",
      { message: "sem permissao" },
      "powerUpService",
    );
  });
});

describe("powerUpService.getActive", () => {
  it("devolve o power-up vigente da RPC", async () => {
    db.definirRpc("my_active_power_up", {
      data: { slug: "turbo-tatico", multiplier: 1.25, remaining_seconds: 3600 },
      error: null,
    });

    const ativo = await powerUpService.getActive();

    expect(ativo).toEqual({ slug: "turbo-tatico", multiplier: 1.25, remaining_seconds: 3600 });
    expect(db.state.calls.filter((c: any) => c.op === "rpc").map((c: any) => c.args[0])).toEqual(["my_active_power_up"]);
  });

  it("sem power-up vigente devolve null, nao erro", async () => {
    db.definirRpc("my_active_power_up", { data: null, error: null });

    await expect(powerUpService.getActive()).resolves.toBeNull();
    expect(espiao.apiError).not.toHaveBeenCalled();
  });
});

describe("powerUpService.activate", () => {
  it("ativa pelo slug e normaliza o multiplicador", async () => {
    db.definirRpc("activate_power_up", {
      data: {
        power_up: { slug: "turbo-tatico", name: "Turbo Tatico", multiplier: "1.25" },
        multiplier: "1.25",
        coins: 880,
      },
      error: null,
    });

    const ativacao = await powerUpService.activate("turbo-tatico");

    expect(ativacao.coins).toBe(880);
    expect(ativacao.multiplier).toBe(1.25);
    expect(db.state.calls.find((c: any) => c.op === "rpc").args).toEqual([
      "activate_power_up",
      { _slug: "turbo-tatico" },
    ]);
  });

  it("traduz as recusas de negocio do servidor", async () => {
    db.definirRpc("activate_power_up", {
      data: null,
      error: { message: "ja existe power-up ativo" },
    });

    await expect(powerUpService.activate("turbo-tatico")).rejects.toThrow(
      "Voce ja tem um power-up ativo. Espere ele terminar.",
    );

    db.definirRpc("activate_power_up", { data: null, error: { message: "moedas insuficientes" } });
    await expect(powerUpService.activate("turbo-tatico")).rejects.toThrow(
      "Moedas insuficientes para ativar este power-up.",
    );
  });

  it("erro de infraestrutura nao mostra o texto cru do Postgres", async () => {
    db.definirRpc("activate_power_up", {
      data: null,
      error: { message: 'function public.activate_power_up(text) does not exist' },
    });

    await expect(powerUpService.activate("turbo-tatico")).rejects.toThrow(
      "Nao foi possivel ativar o power-up.",
    );
  });
});
