import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  predictionMarketService,
  fetchOddsHistory,
  fetchOracleAggregates,
  STAKE_REJECTION_MESSAGES,
  ADMIN_REJECTION_MESSAGES,
} from "@/services/predictionMarketService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], rpcRes: { data: null, error: null } };
  const proxima = (chave: string) => {
    const f = state.filas.get(chave);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {
      then: (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err),
    };
    for (const op of ["select", "eq", "order", "limit"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = async () => proxima(tabela);
    b.single = async () => proxima(tabela);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args] });
      return Promise.resolve(state.rpcRes);
    },
    ler: (t: string, resposta: any) => state.filas.set(t, [resposta]),
    rpcs: () => state.calls.filter((c: any) => c.op === "rpc"),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

const espiao = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));
vi.mock("@/services/loggingService", () => ({ logger: { error: espiao.error } }));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.rpcRes = { data: null, error: null };
  espiao.error.mockReset();
});

describe("predictionMarketService — leitura", () => {
  it("list ordena as opções por sort_order", async () => {
    db.ler("prediction_markets", {
      data: [{
        id: "m1",
        options: [
          { id: "o2", sort_order: 2, pool: 10 },
          { id: "o1", sort_order: 1, pool: 5 },
        ],
      }],
      error: null,
    });

    const r = await predictionMarketService.list();

    expect(r[0].options.map((o) => o.id)).toEqual(["o1", "o2"]);
    expect(db.tabela("prediction_markets").find((c: any) => c.op === "order").args)
      .toEqual(["locks_at", { ascending: false }]);
    expect(db.tabela("prediction_markets").find((c: any) => c.op === "limit").args).toEqual([50]);
  });

  it("list tolera mercado sem options", async () => {
    db.ler("prediction_markets", { data: [{ id: "m1", options: null }], error: null });
    const r = await predictionMarketService.list();
    expect(r[0].options).toEqual([]);
  });

  it("list devolve [] com data null", async () => {
    db.ler("prediction_markets", { data: null, error: null });
    await expect(predictionMarketService.list()).resolves.toEqual([]);
  });

  it("list registra e propaga erro", async () => {
    db.ler("prediction_markets", { data: null, error: new Error("rls") });
    await expect(predictionMarketService.list()).rejects.toThrow("rls");
    expect(espiao.error).toHaveBeenCalled();
  });

  it("myStakes limita a 200 e ordena por data", async () => {
    db.ler("prediction_stakes", { data: [{ id: "s1" }], error: null });

    const r = await predictionMarketService.myStakes();

    expect(r).toHaveLength(1);
    expect(db.tabela("prediction_stakes").find((c: any) => c.op === "limit").args).toEqual([200]);
    expect(db.tabela("prediction_stakes").find((c: any) => c.op === "order").args)
      .toEqual(["created_at", { ascending: false }]);
  });

  it("myStakes devolve [] e propaga erro", async () => {
    db.ler("prediction_stakes", { data: null, error: null });
    await expect(predictionMarketService.myStakes()).resolves.toEqual([]);

    db.ler("prediction_stakes", { data: null, error: new Error("offline") });
    await expect(predictionMarketService.myStakes()).rejects.toThrow("offline");
  });

  it("adminEvents filtra pelo mercado quando informado", async () => {
    db.ler("prediction_admin_events", { data: [], error: null });

    await predictionMarketService.adminEvents("m1");

    expect(db.tabela("prediction_admin_events").find((c: any) => c.op === "eq").args).toEqual(["market_id", "m1"]);
  });

  it("adminEvents sem filtro não chama eq", async () => {
    db.ler("prediction_admin_events", { data: [{ id: "e1" }], error: null });

    const r = await predictionMarketService.adminEvents();

    expect(r).toHaveLength(1);
    expect(db.tabela("prediction_admin_events").some((c: any) => c.op === "eq")).toBe(false);
  });

  it("adminEvents propaga erro", async () => {
    db.ler("prediction_admin_events", { data: null, error: new Error("admin only") });
    await expect(predictionMarketService.adminEvents()).rejects.toThrow("admin only");
  });
});

describe("predictionMarketService — aportes", () => {
  it("placeStake encaminha a chave idempotente", async () => {
    db.state.rpcRes = { data: { ok: true, stake_id: "s1", new_balance: 100 }, error: null };

    const r = await predictionMarketService.placeStake("m1", "o1", 50, "k1");

    expect(r.ok).toBe(true);
    expect(db.rpcs()[0].args).toEqual(["place_prediction_stake", {
      p_market_id: "m1", p_option_id: "o1", p_amount: 50, p_dedupe_key: "k1",
    }]);
  });

  it("placeStake sem chave envia undefined e devolve ok false sem dado", async () => {
    db.state.rpcRes = { data: null, error: null };

    const r = await predictionMarketService.placeStake("m1", "o1", 50);

    expect(r).toEqual({ ok: false });
    expect(db.rpcs()[0].args[1].p_dedupe_key).toBeUndefined();
  });

  it("placeStake devolve motivo de recusa vindo da RPC", async () => {
    db.state.rpcRes = { data: { ok: false, reason: "insufficient_coins" }, error: null };

    const r = await predictionMarketService.placeStake("m1", "o1", 9999);

    expect(r.reason).toBe("insufficient_coins");
    expect(STAKE_REJECTION_MESSAGES[r.reason as string]).toBeTruthy();
  });

  it("placeStake propaga erro de RPC", async () => {
    db.state.rpcRes = { data: null, error: new Error("boom") };
    await expect(predictionMarketService.placeStake("m1", "o1", 10)).rejects.toThrow("boom");
    expect(espiao.error).toHaveBeenCalled();
  });
});

describe("predictionMarketService — admin", () => {
  it("settle com vencedor informado", async () => {
    db.state.rpcRes = { data: { ok: true, total: 100, paid: 90, rake: 10, conserved: true }, error: null };

    const r = await predictionMarketService.settle("m1", "o1");

    expect(r).toMatchObject({ conserved: true, rake: 10 });
    expect(db.rpcs()[0].args).toEqual(["settle_prediction_market", { p_market_id: "m1", p_winning_option_id: "o1" }]);
  });

  it("settle sem vencedor manda undefined (anulação)", async () => {
    db.state.rpcRes = { data: { ok: true, refunded: true }, error: null };

    const r = await predictionMarketService.settle("m1", null);

    expect(r.refunded).toBe(true);
    expect(db.rpcs()[0].args[1].p_winning_option_id).toBeUndefined();
  });

  it("settle propaga erro", async () => {
    db.state.rpcRes = { data: null, error: new Error("ja apurado") };
    await expect(predictionMarketService.settle("m1", "o1")).rejects.toThrow("ja apurado");
  });

  it("createMarket normaliza descrição nula para string vazia", async () => {
    db.state.rpcRes = { data: { ok: true, market_id: "m1" }, error: null };

    const r = await predictionMarketService.createMarket({
      title: "Quem ganha?", options: ["A", "B"], minStake: 10,
      maxStakePerUser: 100, rakeBps: 500, locksAt: "2026-01-01T00:00:00Z",
    });

    expect(r.market_id).toBe("m1");
    expect(db.rpcs()[0].args[1]).toMatchObject({
      p_title: "Quem ganha?", p_description: "", p_options: ["A", "B"],
      p_min_stake: 10, p_max_stake_per_user: 100, p_rake_bps: 500,
      p_resolves_at: undefined,
    });
  });

  it("createMarket preserva descrição e data de apuração", async () => {
    db.state.rpcRes = { data: { ok: true }, error: null };

    await predictionMarketService.createMarket({
      title: "Pergunta", description: "Detalhe", options: ["A", "B"], minStake: 1,
      maxStakePerUser: 10, rakeBps: 0, locksAt: "2026-01-01T00:00:00Z", resolvesAt: "2026-01-02T00:00:00Z",
    });

    expect(db.rpcs()[0].args[1]).toMatchObject({ p_description: "Detalhe", p_resolves_at: "2026-01-02T00:00:00Z" });
  });

  it("createMarket devolve motivo de recusa", async () => {
    db.state.rpcRes = { data: { ok: false, reason: "need_two_options" }, error: null };

    const r = await predictionMarketService.createMarket({
      title: "X", options: ["A"], minStake: 1, maxStakePerUser: 10, rakeBps: 0, locksAt: "2026-01-01",
    });

    expect(ADMIN_REJECTION_MESSAGES[r.reason as string]).toBeTruthy();
  });

  it("createMarket propaga erro", async () => {
    db.state.rpcRes = { data: null, error: new Error("rls") };
    await expect(predictionMarketService.createMarket({
      title: "X", options: ["A", "B"], minStake: 1, maxStakePerUser: 10, rakeBps: 0, locksAt: "x",
    })).rejects.toThrow("rls");
  });

  it("transition encaminha a ação pedida", async () => {
    db.state.rpcRes = { data: { ok: true, action: "lock" }, error: null };

    const r = await predictionMarketService.transition("m1", "lock");

    expect(r.action).toBe("lock");
    expect(db.rpcs()[0].args).toEqual(["transition_prediction_market", { p_market_id: "m1", p_action: "lock" }]);
  });

  it("transition devolve ok false sem dado e propaga erro", async () => {
    db.state.rpcRes = { data: null, error: null };
    await expect(predictionMarketService.transition("m1", "void")).resolves.toEqual({ ok: false });

    db.state.rpcRes = { data: null, error: new Error("nao rascunho") };
    await expect(predictionMarketService.transition("m1", "publish")).rejects.toThrow("nao rascunho");
  });
});

describe("funções de agregação", () => {
  it("fetchOddsHistory converte o valor para número", async () => {
    db.state.rpcRes = { data: [{ bucket_end: "t1", option_id: "o1", amount: "42" }], error: null };

    const r = await fetchOddsHistory("m1", 10);

    expect(r[0].amount).toBe(42);
    expect(db.rpcs()[0].args).toEqual(["get_prediction_odds_history", { p_market_id: "m1", p_buckets: 10 }]);
  });

  it("fetchOddsHistory usa 40 buckets por padrão e devolve [] sem dado", async () => {
    db.state.rpcRes = { data: null, error: null };

    await expect(fetchOddsHistory("m1")).resolves.toEqual([]);
    expect(db.rpcs()[0].args[1].p_buckets).toBe(40);
  });

  it("fetchOddsHistory propaga erro", async () => {
    db.state.rpcRes = { data: null, error: new Error("boom") };
    await expect(fetchOddsHistory("m1")).rejects.toThrow("boom");
  });

  it("fetchOracleAggregates converte bigint/numeric em número", async () => {
    db.state.rpcRes = {
      data: [{
        user_id: "u1", markets: "3", stakes: "7", total_staked: "150",
        total_payout: "180", hits: "4", weighted_edge: "0.15", weighted_brier: "0.2",
      }],
      error: null,
    };

    const r = await fetchOracleAggregates();

    expect(r[0]).toEqual({
      userId: "u1", markets: 3, stakes: 7, totalStaked: 150,
      totalPayout: 180, hits: 4, weightedEdge: 0.15, weightedBrier: 0.2,
    });
  });

  it("fetchOracleAggregates devolve [] sem dado e propaga erro", async () => {
    db.state.rpcRes = { data: null, error: null };
    await expect(fetchOracleAggregates()).resolves.toEqual([]);

    db.state.rpcRes = { data: null, error: new Error("boom") };
    await expect(fetchOracleAggregates()).rejects.toThrow("boom");
  });

  it("toda recusa conhecida tem mensagem em português", () => {
    for (const chave of [
      "unauthenticated", "market_not_found", "market_closed", "unknown_option",
      "invalid_amount", "below_minimum", "over_user_cap", "insufficient_coins", "option_switch_forbidden",
    ]) {
      expect(STAKE_REJECTION_MESSAGES[chave]).toBeTruthy();
    }
    expect(Object.keys(ADMIN_REJECTION_MESSAGES)).toHaveLength(14);
  });
});
