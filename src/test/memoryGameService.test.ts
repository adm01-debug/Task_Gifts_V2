import { beforeEach, describe, expect, it, vi } from "vitest";

type Res = { data: unknown; error: unknown };
const ok = (data: unknown): Res => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = { rows: new Map<string, unknown>(), rpc: new Map<string, unknown>(), rpcArgs: [] as Array<{ fn: string; args: Record<string, unknown> }> };
  const builder = (table: string) => {
    const b = {
      select: () => b,
      eq: () => b,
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

const { memoryGameService } = await import("@/services/memoryGameService");

describe("memoryGameService", () => {
  beforeEach(() => db.reset());

  it("lista baralhos ativos e devolve vazio quando não há nenhum", async () => {
    db.set("memory_decks", ok(null));
    await expect(memoryGameService.listDecks()).resolves.toEqual([]);
  });

  it("propaga a falha ao listar baralhos", async () => {
    db.set("memory_decks", { data: null, error: { message: "rls" } });
    await expect(memoryGameService.listDecks()).rejects.toMatchObject({ message: "rls" });
  });

  it("inicia a partida pela RPC do baralho", async () => {
    db.setRpc("start_memory_session", ok({ success: true, session_id: "s1" }));
    await expect(memoryGameService.start("d1")).resolves.toEqual({ success: true, session_id: "s1" });
    expect(db.state.rpcArgs[0]).toEqual({ fn: "start_memory_session", args: { p_deck_id: "d1" } });
  });

  it("arredonda e nunca manda jogadas negativas ao finalizar", async () => {
    db.setRpc("finish_memory_session", ok({ success: true, coins: 5 }));
    await memoryGameService.finish("s1", -4, 2.9);
    expect(db.state.rpcArgs[0].args).toEqual({ p_session_id: "s1", p_moves: 0, p_matched_pairs: 2 });
  });

  it("devolve falha controlada quando a finalização não traz corpo", async () => {
    db.setRpc("finish_memory_session", ok(null));
    await expect(memoryGameService.finish("s1", 10, 6)).resolves.toEqual({ success: false });
  });

  it("limita o intervalo do ranking entre 1 e 90 dias e o tamanho entre 1 e 100", async () => {
    db.setRpc("get_memory_leaderboard", ok([]));
    await memoryGameService.leaderboard(null, 500, 5000);
    expect(db.state.rpcArgs[0].args).toEqual({ p_days: 90, p_limit: 100 });

    await memoryGameService.leaderboard("d1", 0, 0);
    expect(db.state.rpcArgs[1].args).toEqual({ p_deck_id: "d1", p_days: 1, p_limit: 1 });
  });

  it("pede o ranking de todos os baralhos quando não recebe um específico", async () => {
    db.setRpc("get_memory_leaderboard", ok([]));
    await memoryGameService.leaderboard(null);
    expect(db.state.rpcArgs[0].args).not.toHaveProperty("p_deck_id");
  });

  it("devolve vazio quando o ranking não traz linhas", async () => {
    db.setRpc("get_memory_leaderboard", ok(null));
    await expect(memoryGameService.leaderboard(null)).resolves.toEqual([]);
  });

  it("propaga a falha do ranking em vez de mostrar pódio vazio", async () => {
    db.setRpc("get_memory_leaderboard", { data: null, error: { message: "fora" } });
    await expect(memoryGameService.leaderboard(null)).rejects.toMatchObject({ message: "fora" });
  });
});