import { beforeEach, describe, expect, it, vi } from "vitest";
import { dailyWagerService } from "@/services/dailyWagerService";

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
    for (const op of ["select", "eq", "order", "limit"]) {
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

describe("dailyWagerService — pergunta do dia", () => {
  it("chama a RPC e sanea o payload", async () => {
    h.state.rpcResp = {
      data: {
        question: {
          id: "q1", question: "Quem descobriu o Brasil?", difficulty: "easy",
          options: [{ id: "a", label: "Cabral" }, { id: "b", label: "Pedro Álvares" }],
          multiplier: 2, max_stake: 100,
        },
        entry: null,
        balance: "500",
      },
      error: null,
    };

    const s = await dailyWagerService.getToday();

    expect(h.state.rpcCalls[0].nome).toBe("get_daily_wager");
    expect(s.question?.id).toBe("q1");
    expect(s.balance).toBe(500);
    expect(s.entry).toBeNull();
  });

  it("descarta a pergunta com menos de duas alternativas", async () => {
    h.state.rpcResp = {
      data: {
        question: { id: "q1", question: "Pergunta", options: [{ id: "a", label: "A" }] },
        entry: null,
        balance: 10,
      },
      error: null,
    };

    const s = await dailyWagerService.getToday();

    expect(s.question).toBeNull();
    expect(s.balance).toBe(10);
  });

  it("registra o log e propaga o erro", async () => {
    h.state.rpcResp = { data: null, error: new Error("offline") };

    await expect(dailyWagerService.getToday()).rejects.toThrow("offline");
    expect(h.state.logs[0][1]).toBe("dailyWagerService.getToday");
  });
});

describe("dailyWagerService — envio da aposta", () => {
  it("arredonda a aposta e respeita o mínimo de 1", async () => {
    h.state.rpcResp = { data: { success: true, entry_id: "e1" }, error: null };

    await dailyWagerService.submit("q1", "a", 12.9);
    await dailyWagerService.submit("q1", "a", 0.4);
    await dailyWagerService.submit("q1", "a", -50);

    expect(h.state.rpcCalls.map((c: any) => c.args)).toEqual([
      { p_question_id: "q1", p_option: "a", p_stake: 12 },
      { p_question_id: "q1", p_option: "a", p_stake: 1 },
      { p_question_id: "q1", p_option: "a", p_stake: 1 },
    ]);
  });

  it("devolve o resultado do servidor intacto", async () => {
    h.state.rpcResp = {
      data: { success: true, is_correct: false, coins_delta: -50, balance: 450, correct_option: "b" },
      error: null,
    };

    const r = await dailyWagerService.submit("q1", "a", 50);

    expect(r.is_correct).toBe(false);
    expect(r.coins_delta).toBe(-50);
    expect(r.balance).toBe(450);
    expect(r.correct_option).toBe("b");
  });

  it("sem corpo devolve falha segura", async () => {
    await expect(dailyWagerService.submit("q1", "a", 5)).resolves.toEqual({ success: false });
  });

  it("registra o log e propaga o erro", async () => {
    h.state.rpcResp = { data: null, error: new Error("saldo insuficiente") };

    await expect(dailyWagerService.submit("q1", "a", 5)).rejects.toThrow("saldo insuficiente");
    expect(h.state.logs[0][1]).toBe("dailyWagerService.submit");
  });
});

describe("dailyWagerService — histórico", () => {
  it("ordena do mais recente e respeita o padrão de 10", async () => {
    h.state.filas.set("wager_entries", [{ data: [{ id: "e1" }], error: null }]);

    const r = await dailyWagerService.history();

    expect(r).toHaveLength(1);
    const c = h.state.calls;
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: false }]);
    expect(c.find((x: any) => x.op === "limit").args).toEqual([10]);
    expect(c.find((x: any) => x.op === "select").args[0]).toContain("wager_questions(question, scheduled_date)");
  });

  it.each([
    [0, 1],
    [-5, 1],
    [999, 50],
    [7.9, 7],
  ])("limite %s vira %s", async (entrada, esperado) => {
    h.state.filas.set("wager_entries", [{ data: [], error: null }]);

    await dailyWagerService.history(entrada);

    expect(h.state.calls.find((x: any) => x.op === "limit").args).toEqual([esperado]);
  });

  it("devolve [] sem dado e propaga erro", async () => {
    await expect(dailyWagerService.history()).resolves.toEqual([]);

    h.state.filas.set("wager_entries", [{ data: null, error: new Error("boom") }]);
    await expect(dailyWagerService.history()).rejects.toThrow("boom");
    expect(h.state.logs[0][1]).toBe("dailyWagerService.history");
  });
});

describe("dailyWagerService — ranking", () => {
  it("limita entre 1 e 100 e usa a janela informada", async () => {
    h.state.rpcResp = { data: [], error: null };

    await dailyWagerService.leaderboard(30, 500);
    await dailyWagerService.leaderboard(7, 0);

    expect(h.state.rpcCalls[0]).toEqual({ nome: "get_wager_leaderboard", args: { p_days: 30, p_limit: 100 } });
    expect(h.state.rpcCalls[1]).toEqual({ nome: "get_wager_leaderboard", args: { p_days: 7, p_limit: 1 } });
  });

  it("sanea as linhas do ranking", async () => {
    h.state.rpcResp = {
      data: [{ user_id: "u1", display_name: "Ana", entries: 4, correct_count: 3, accuracy: 75, rank: 1 }],
      error: null,
    };

    const r = await dailyWagerService.leaderboard();

    expect(r[0].userId).toBe("u1");
    expect(r[0].accuracy).toBe(75);
  });

  it("registra o log e propaga o erro", async () => {
    h.state.rpcResp = { data: null, error: new Error("rls") };

    await expect(dailyWagerService.leaderboard()).rejects.toThrow("rls");
    expect(h.state.logs[0][1]).toBe("dailyWagerService.leaderboard");
  });
});
