type Res = { data: unknown; error: unknown };
import { beforeEach, describe, expect, it, vi } from "vitest";

const ok = (data: unknown) => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = { rows: new Map<string, unknown>(), rpc: new Map<string, unknown>(), rpcArgs: [] as Array<{ fn: string; args: Record<string, unknown> }> };
  const builder = (table: string) => {
    const b = {
      select: () => b,
      eq: () => b,
      neq: () => b,
      order: () => b,
      limit: () => b,
      maybeSingle: async () => state.rows.get(table) ?? ok(null),
      single: async () => state.rows.get(table) ?? ok(null),
      then: (resolve: (v: any) => unknown) => Promise.resolve(state.rows.get(table) ?? ok([])).then(resolve),
    };
    return b;
  };
  return {
    state,
    set: (t: string, r: unknown) => state.rows.set(t, r),
    setRpc: (fn: string, r: unknown) => state.rpc.set(fn, r),
    reset: () => { state.rows.clear(); state.rpc.clear(); state.rpcArgs.length = 0; },
    from: vi.fn((t: string) => builder(t)),
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      state.rpcArgs.push({ fn, args });
      return state.rpc.get(fn) ?? ok(null);
    }),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));
vi.mock("@/services/loggingService", () => ({
  logger: { error: vi.fn(), apiError: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const { tradingCardsService } = await import("@/services/tradingCardsService");

describe("tradingCardsService", () => {
  beforeEach(() => db.reset());

  it("abre o pacote pelo id informado", async () => {
    db.setRpc("open_card_pack", ok({ success: true, cards: [{ id: "c1" }] }));
    await expect(tradingCardsService.openPack("p1")).resolves.toMatchObject({ success: true });
    expect(db.state.rpcArgs[0]).toEqual({ fn: "open_card_pack", args: { p_pack_id: "p1" } });
  });

  it("não inventa sucesso quando a abertura volta sem corpo", async () => {
    db.setRpc("open_card_pack", ok(null));
    await expect(tradingCardsService.openPack("p1")).resolves.toEqual({ success: false });
  });

  it("propõe a troca com a mensagem opcional", async () => {
    db.setRpc("propose_card_trade", ok({ success: true, id: "t1" }));
    await tradingCardsService.proposeTrade({
      responderId: "u2", offeredCardId: "c1", requestedCardId: "c2", message: "topa?",
    });
    expect(db.state.rpcArgs[0].args).toEqual({
      p_responder_id: "u2", p_offered_card_id: "c1", p_requested_card_id: "c2", p_message: "topa?",
    });
  });

  it("omite a mensagem quando ela vem vazia", async () => {
    db.setRpc("propose_card_trade", ok({ success: true }));
    await tradingCardsService.proposeTrade({ responderId: "u2", offeredCardId: "c1", requestedCardId: "c2", message: "" });
    expect(db.state.rpcArgs[0].args).not.toHaveProperty("p_message");
  });

  it.each(["accept", "decline", "cancel"] as const)("responde a troca com a ação %s", async (acao) => {
    db.setRpc("respond_card_trade", ok({ success: true }));
    await tradingCardsService.respondTrade("t1", acao);
    expect(db.state.rpcArgs[0].args).toEqual({ p_trade_id: "t1", p_action: acao });
  });

  it("devolve lista vazia de recompensas quando a RPC não retorna array", async () => {
    db.setRpc("get_card_set_rewards", ok({ erro: "formato inesperado" }));
    await expect(tradingCardsService.listSetRewards()).resolves.toEqual([]);
  });

  it("devolve as recompensas de coleção quando vêm em array", async () => {
    db.setRpc("get_card_set_rewards", ok([{ set_code: "A", owned: 3 }]));
    await expect(tradingCardsService.listSetRewards()).resolves.toEqual([{ set_code: "A", owned: 3 }]);
  });

  it("resgata a recompensa de coleção com código e marco", async () => {
    db.setRpc("claim_card_set_reward", ok({ success: true, coins: 50 }));
    await expect(tradingCardsService.claimSetReward("A", 50)).resolves.toMatchObject({ success: true });
    expect(db.state.rpcArgs[0].args).toEqual({ p_set_code: "A", p_milestone: 50 });
  });

  it("propaga a falha da RPC de troca", async () => {
    db.setRpc("respond_card_trade", { data: null, error: { message: "carta travada" } });
    await expect(tradingCardsService.respondTrade("t1", "accept")).rejects.toMatchObject({ message: "carta travada" });
  });
});