import { beforeEach, describe, expect, it, vi } from "vitest";
import { lightningQuizService } from "@/services/lightningQuizService";

const h = vi.hoisted(() => {
  const state: any = { rpcResp: { data: null, error: null }, rpcCalls: [] as any[], filas: new Map<string, any[]>(), calls: [] as any[], logs: [] as any[] };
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
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: h.rpc, from: h.from } }));
vi.mock("@/services/loggingService", () => ({
  logger: { error: (...a: any[]) => h.log(...a), apiError: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

beforeEach(() => {
  h.state.rpcCalls.length = 0;
  h.state.calls.length = 0;
  h.state.logs.length = 0;
  h.state.filas.clear();
  h.state.rpcResp = { data: null, error: null };
});

describe("lightningQuizService — início", () => {
  it("chama a RPC sem parâmetros e devolve a sessão", async () => {
    h.state.rpcResp = { data: { success: true, session_id: "s1", total: 10, question: { id: "q1" } }, error: null };

    const r = await lightningQuizService.start();

    expect(h.state.rpcCalls[0]).toEqual({ nome: "start_lightning_round", args: undefined });
    expect(r.session_id).toBe("s1");
    expect(r.total).toBe(10);
  });

  it("sem corpo devolve falha segura", async () => {
    await expect(lightningQuizService.start()).resolves.toEqual({ success: false });
  });

  it("erro propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: new Error("limite diário atingido") };

    await expect(lightningQuizService.start()).rejects.toThrow("limite diário atingido");
    expect(h.state.logs[0][1]).toBe("lightningQuizService.start");
  });
});

describe("lightningQuizService — resposta", () => {
  it("envia sessão, índice e alternativa", async () => {
    h.state.rpcResp = { data: { success: true, is_correct: true, index: 2 }, error: null };

    const r = await lightningQuizService.answer("s1", 2, false);

    expect(h.state.rpcCalls[0]).toEqual({
      nome: "answer_lightning_question",
      args: { p_session_id: "s1", p_idx: 2, p_answer: false },
    });
    expect(r.is_correct).toBe(true);
  });

  it("preserva o motivo de recusa do servidor", async () => {
    h.state.rpcResp = { data: { success: false, reason: "expired" }, error: null };

    const r = await lightningQuizService.answer("s1", 0, true);

    expect(r.reason).toBe("expired");
  });

  it("sem corpo devolve falha segura", async () => {
    await expect(lightningQuizService.answer("s1", 0, true)).resolves.toEqual({ success: false });
  });

  it("erro propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: new Error("sessão encerrada") };

    await expect(lightningQuizService.answer("s1", 0, true)).rejects.toThrow("sessão encerrada");
    expect(h.state.logs[0][1]).toBe("lightningQuizService.answer");
  });
});

describe("lightningQuizService — encerramento", () => {
  it("credita o resultado da rodada", async () => {
    h.state.rpcResp = {
      data: { success: true, correct_count: 8, coins_awarded: 50, xp_awarded: 120, best_streak: 5 },
      error: null,
    };

    const r = await lightningQuizService.finish("s1");

    expect(h.state.rpcCalls[0]).toEqual({ nome: "finish_lightning_round", args: { p_session_id: "s1" } });
    expect(r.coins_awarded).toBe(50);
  });

  it("sem corpo devolve falha segura", async () => {
    await expect(lightningQuizService.finish("s1")).resolves.toEqual({ success: false });
  });

  it("erro propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: new Error("boom") };

    await expect(lightningQuizService.finish("s1")).rejects.toThrow("boom");
    expect(h.state.logs[0][1]).toBe("lightningQuizService.finish");
  });
});

describe("lightningQuizService — histórico", () => {
  it("lista só as rodadas encerradas, das mais recentes", async () => {
    h.ler("lightning_quiz_sessions", { data: [{ id: "s1", status: "finished" }], error: null });

    const r = await lightningQuizService.history();

    expect(r).toHaveLength(1);
    const c = h.tabela("lightning_quiz_sessions");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["status", "finished"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["started_at", { ascending: false }]);
    expect(c.find((x: any) => x.op === "limit").args).toEqual([10]);
  });

  it("devolve [] sem dado e propaga erro", async () => {
    await expect(lightningQuizService.history()).resolves.toEqual([]);

    h.ler("lightning_quiz_sessions", { data: null, error: new Error("rls") });
    await expect(lightningQuizService.history()).rejects.toThrow("rls");
    expect(h.state.logs[0][1]).toBe("lightningQuizService.history");
  });
});
