import { beforeEach, describe, expect, it, vi } from "vitest";
import { bingoService } from "@/services/bingoService";

const h = vi.hoisted(() => {
  const state: any = {
    rpcResp: { data: null, error: null },
    rpcCalls: [] as any[],
    filas: new Map<string, any[]>(),
    calls: [] as any[],
    logs: [] as any[],
  };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "order"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    return b;
  };
  return {
    state,
    rpc: (nome: string, args?: any) => { state.rpcCalls.push({ nome, args }); return Promise.resolve(state.rpcResp); },
    from: (t: string) => builder(t),
    log: (...a: any[]) => state.logs.push(a),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: h.rpc, from: h.from } }));
vi.mock("@/services/loggingService", () => ({
  logger: { error: (...a: any[]) => h.log(...a), info: vi.fn(), warn: vi.fn() },
}));

beforeEach(() => {
  h.state.rpcCalls.length = 0;
  h.state.calls.length = 0;
  h.state.logs.length = 0;
  h.state.filas.clear();
  h.state.rpcResp = { data: null, error: null };
});

describe("bingoService — cartela", () => {
  it.each([
    [undefined, undefined],
    [null, undefined],
    ["", undefined],
    ["   ", undefined],
    [" b1 ", "b1"],
  ])("board %s vira %s", async (entrada, esperado) => {
    h.state.rpcResp = { data: { success: true }, error: null };

    await bingoService.getOrCreateCard(entrada);

    expect(h.state.rpcCalls[0]).toEqual({ nome: "get_or_create_bingo_card", args: { p_board_id: esperado } });
  });

  it("devolve o resultado do servidor", async () => {
    h.state.rpcResp = { data: { success: true, card_id: "c1", lines_awarded: 2, coins_awarded: 40 }, error: null };

    const r = await bingoService.getOrCreateCard("b1");

    expect(r.card_id).toBe("c1");
    expect(r.lines_awarded).toBe(2);
  });

  it("sem corpo devolve falha segura", async () => {
    await expect(bingoService.getOrCreateCard()).resolves.toEqual({ success: false });
  });

  it("registra o log e propaga o erro", async () => {
    h.state.rpcResp = { data: null, error: new Error("sem tarefas") };

    await expect(bingoService.getOrCreateCard()).rejects.toThrow("sem tarefas");
    expect(h.state.logs[0][1]).toBe("bingoService.getOrCreateCard");
  });
});

describe("bingoService — sincronização", () => {
  it("envia o id da cartela e devolve o progresso", async () => {
    h.state.rpcResp = {
      data: { success: true, new_lines: 1, progress: [{ position: 3, value: 2 }] },
      error: null,
    };

    const r = await bingoService.sync("c1");

    expect(h.state.rpcCalls[0]).toEqual({ nome: "sync_bingo_card", args: { p_card_id: "c1" } });
    expect(r.new_lines).toBe(1);
    expect(r.progress).toEqual([{ position: 3, value: 2 }]);
  });

  it("sem corpo devolve falha segura", async () => {
    await expect(bingoService.sync("c1")).resolves.toEqual({ success: false });
  });

  it("registra o log e propaga o erro", async () => {
    h.state.rpcResp = { data: null, error: new Error("cartela inexistente") };

    await expect(bingoService.sync("c1")).rejects.toThrow("cartela inexistente");
    expect(h.state.logs[0][1]).toBe("bingoService.sync");
  });
});

describe("bingoService — marcações", () => {
  it("filtra pela cartela e ordena por posição", async () => {
    h.state.filas.set("bingo_marks", [{ data: [{ position: 1, metric_key: "k" }], error: null }]);

    const r = await bingoService.marks("c1");

    expect(r).toHaveLength(1);
    const c = h.state.calls;
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["card_id", "c1"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["position", { ascending: true }]);
  });

  it("devolve [] sem dado e propaga erro", async () => {
    await expect(bingoService.marks("c1")).resolves.toEqual([]);

    h.state.filas.set("bingo_marks", [{ data: null, error: new Error("boom") }]);
    await expect(bingoService.marks("c1")).rejects.toThrow("boom");
    expect(h.state.logs[0][1]).toBe("bingoService.marks");
  });
});
