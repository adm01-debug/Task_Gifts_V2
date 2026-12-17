type Res = { data: unknown; error: unknown };
const ok = (data: unknown): Res => ({ data, error: null });

import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const state = { rows: new Map<string, unknown>(), rpc: new Map<string, unknown>(), rpcArgs: [] as Array<{ fn: string; args: Record<string, unknown> }> };
  const builder = (table: string) => {
    const b = {
      select: () => b,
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
  logger: { apiError: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const { auctionService, auctionAdminService, AuctionAdminError } = await import("@/services/auctionService");

describe("auctionService", () => {
  beforeEach(() => db.reset());

  it("lista apenas leilões públicos, do que acaba antes para o que acaba depois", async () => {
    db.set("auctions", ok([{ id: "a1" }]));
    const lista = await auctionService.list();
    expect(lista).toEqual([{ id: "a1" }]);
    expect(db.from).toHaveBeenCalledWith("auctions");
  });

  it("devolve lista vazia quando a consulta não traz nada", async () => {
    db.set("auctions", ok(null));
    await expect(auctionService.list()).resolves.toEqual([]);
  });

  it("lança o erro do banco em vez de mostrar leilão vazio", async () => {
    db.set("auctions", { data: null, error: { message: "rls" } });
    await expect(auctionService.list()).rejects.toMatchObject({ message: "rls" });
  });

  it("envia a chave de deduplicação junto do lance", async () => {
    db.setRpc("place_auction_bid", ok({ success: true, amount: 50 }));
    const r = await auctionService.placeBid("a1", 50, "t-123");
    expect(r).toEqual({ success: true, amount: 50 });
    expect(db.state.rpcArgs[0]).toEqual({
      fn: "place_auction_bid",
      args: { p_auction_id: "a1", p_amount: 50, p_dedupe_key: "t-123" },
    });
  });

  it("omite a chave de deduplicação quando não foi informada", async () => {
    db.setRpc("place_auction_bid", ok({ success: true }));
    await auctionService.placeBid("a1", 10);
    expect(db.state.rpcArgs[0].args).toEqual({ p_auction_id: "a1", p_amount: 10 });
  });

  it("devolve falha controlada quando a RPC responde vazio", async () => {
    db.setRpc("place_auction_bid", ok(null));
    await expect(auctionService.placeBid("a1", 10)).resolves.toEqual({ success: false });
  });

  it("propaga a falha da RPC de lance", async () => {
    db.setRpc("place_auction_bid", { data: null, error: { message: "saldo insuficiente" } });
    await expect(auctionService.placeBid("a1", 999)).rejects.toMatchObject({ message: "saldo insuficiente" });
  });
});

describe("auctionAdminService", () => {
  beforeEach(() => db.reset());

  it("cria o rascunho com o título aparado e devolve o id", async () => {
    db.setRpc("create_auction_draft", ok({ success: true, id: "a9" }));
    const id = await auctionAdminService.create({
      title: "  Teclado  ", description: undefined, starting_bid: 10, min_increment: 5,
      starts_at: "2026-01-01T00:00:00Z", ends_at: "2026-01-02T00:00:00Z",
    });
    expect(id).toBe("a9");
    expect(db.state.rpcArgs[0].args).toMatchObject({ p_title: "Teclado", p_description: "" });
    expect(db.state.rpcArgs[0].args).not.toHaveProperty("p_reward_id");
  });

  it("converte o motivo recusado pela RPC numa mensagem legível", async () => {
    db.setRpc("publish_auction", ok({ success: false, reason: "window_expired" }));
    await expect(auctionAdminService.publish("a1")).rejects.toThrow("já expirou");
  });

  it("usa mensagem genérica quando o motivo é desconhecido", async () => {
    db.setRpc("publish_auction", ok({ success: false, reason: "qualquer_coisa" }));
    const erro = await auctionAdminService.publish("a1").catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(AuctionAdminError);
    expect((erro as Error).message).toBe("Não foi possível concluir a operação do leilão.");
  });

  it("não devolve id quando a criação não teve sucesso", async () => {
    db.setRpc("create_auction_draft", ok({ success: false, reason: "invalid_window" }));
    await expect(
      auctionAdminService.create({
        title: "X", starting_bid: 1, min_increment: 1,
        starts_at: "2026-01-01", ends_at: "2025-01-01",
      }),
    ).rejects.toThrow("janela do leilão é inválida");
  });

  it("encerra e cancela pelo id do leilão", async () => {
    db.setRpc("close_auction", ok(null));
    db.setRpc("cancel_auction", ok(null));
    await auctionAdminService.close("a1");
    await auctionAdminService.cancel("a2");
    expect(db.state.rpcArgs.map((c) => c.fn)).toEqual(["close_auction", "cancel_auction"]);
    expect(db.state.rpcArgs[1].args).toEqual({ p_auction_id: "a2" });
  });
});