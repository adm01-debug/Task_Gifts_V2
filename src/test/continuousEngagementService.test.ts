import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyReverse,
  continuousEngagementService,
  normalizeAnswer,
} from "@/services/continuousEngagementService";

const h = vi.hoisted(() => {
  const state: any = { rpcCalls: [] as any[], rpcResp: { data: null, error: null } as any, logs: [] as any[] };
  return {
    state,
    rpc: (nome: string, args?: any) => { state.rpcCalls.push({ nome, args }); return Promise.resolve(state.rpcResp); },
    log: (...a: any[]) => state.logs.push(a),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: h.rpc } }));
vi.mock("@/services/loggingService", () => ({
  logger: { error: (...a: any[]) => h.log(...a), apiError: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

beforeEach(() => {
  h.state.rpcCalls.length = 0;
  h.state.logs.length = 0;
  h.state.rpcResp = { data: null, error: null };
});

describe("normalizeAnswer", () => {
  it("slider usa a própria nota de 0 a 10", () => {
    expect(normalizeAnswer("slider", 7)).toBe(7);
    expect(normalizeAnswer("slider", 0)).toBe(0);
    expect(normalizeAnswer("slider", 10)).toBe(10);
  });

  it("slider fora da faixa é preso", () => {
    expect(normalizeAnswer("slider", -3)).toBe(0);
    expect(normalizeAnswer("slider", 42)).toBe(10);
  });

  it("estrelas vão de 1 a 5 para 2 a 10", () => {
    expect(normalizeAnswer("stars", 1)).toBe(2);
    expect(normalizeAnswer("stars", 3)).toBe(6);
    expect(normalizeAnswer("stars", 5)).toBe(10);
  });

  it("emoji vai de 1 a 5 para 0 a 10", () => {
    expect(normalizeAnswer("emoji", 1)).toBe(0);
    expect(normalizeAnswer("emoji", 3)).toBe(5);
    expect(normalizeAnswer("emoji", 5)).toBe(10);
  });

  it("percentual divide por 10", () => {
    expect(normalizeAnswer("percentage", 100)).toBe(10);
    expect(normalizeAnswer("percentage", 45)).toBe(4.5);
    expect(normalizeAnswer("percentage", 250)).toBe(10);
  });

  it("cards distribui o índice pela quantidade de opções", () => {
    expect(normalizeAnswer("cards", 0, 5)).toBe(0);
    expect(normalizeAnswer("cards", 4, 5)).toBe(10);
    expect(normalizeAnswer("cards", 2, 5)).toBe(5);
  });

  it("cards com uma única opção é inválido", () => {
    expect(normalizeAnswer("cards", 0, 1)).toBeNull();
  });

  it("checkbox vira 10 ou 0", () => {
    expect(normalizeAnswer("checkbox", true)).toBe(10);
    expect(normalizeAnswer("checkbox", false)).toBe(0);
  });

  it("texto nunca gera nota", () => {
    expect(normalizeAnswer("text", "muito bom")).toBeNull();
    expect(normalizeAnswer("text", 9)).toBeNull();
  });

  it("valor de tipo errado devolve null em vez de NaN", () => {
    expect(normalizeAnswer("slider", "8")).toBeNull();
    expect(normalizeAnswer("stars", null)).toBeNull();
    expect(normalizeAnswer("checkbox", "true")).toBeNull();
  });

  it("formato desconhecido devolve null", () => {
    expect(normalizeAnswer("ranking" as any, 3)).toBeNull();
  });
});

describe("applyReverse", () => {
  it("inverte a nota em perguntas reversas", () => {
    expect(applyReverse(2, true)).toBe(8);
    expect(applyReverse(10, true)).toBe(0);
  });

  it("mantém a nota em perguntas diretas", () => {
    expect(applyReverse(7, false)).toBe(7);
  });

  it("nota nula continua nula", () => {
    expect(applyReverse(null, true)).toBeNull();
    expect(applyReverse(null, false)).toBeNull();
  });
});

describe("continuousEngagementService", () => {
  it("busca o ciclo ativo pela RPC", async () => {
    h.state.rpcResp = { data: [{ id: "c1", status: "active" }], error: null };

    const r = await continuousEngagementService.getActiveCycle();

    expect(h.state.rpcCalls[0].nome).toBe("get_active_engagement_cycle");
    expect(r).toMatchObject({ id: "c1" });
  });

  it("aceita o ciclo vindo como objeto único", async () => {
    h.state.rpcResp = { data: { id: "c2" }, error: null };

    await expect(continuousEngagementService.getActiveCycle()).resolves.toMatchObject({ id: "c2" });
  });

  it("sem ciclo cadastrado devolve null", async () => {
    h.state.rpcResp = { data: [], error: null };

    await expect(continuousEngagementService.getActiveCycle()).resolves.toBeNull();
  });

  it("erro ao buscar ciclo propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: { message: "rls" } };

    await expect(continuousEngagementService.getActiveCycle()).rejects.toEqual({ message: "rls" });
    expect(String(h.state.logs[0][0])).toContain("ciclo de engajamento");
  });

  it("distribui as perguntas do ciclo informado", async () => {
    h.state.rpcResp = { data: [], error: null };

    await continuousEngagementService.getMyQuestions("c1");

    expect(h.state.rpcCalls[0]).toEqual({ nome: "assign_engagement_questions", args: { p_cycle_id: "c1" } });
  });

  it("sem ciclo informado a RPC escolhe o ativo", async () => {
    h.state.rpcResp = { data: [], error: null };

    await continuousEngagementService.getMyQuestions();

    expect(h.state.rpcCalls[0].args).toEqual({ p_cycle_id: undefined });
  });

  it("normaliza opções ausentes para lista vazia", async () => {
    h.state.rpcResp = { data: [{ question_id: "q1", options: null }, { question_id: "q2", options: ["a", "b"] }], error: null };

    const r = await continuousEngagementService.getMyQuestions("c1");

    expect(r[0].options).toEqual([]);
    expect(r[1].options).toEqual(["a", "b"]);
  });

  it("sem perguntas devolve []", async () => {
    h.state.rpcResp = { data: null, error: null };

    await expect(continuousEngagementService.getMyQuestions("c1")).resolves.toEqual([]);
  });

  it("erro ao distribuir perguntas propaga", async () => {
    h.state.rpcResp = { data: null, error: { message: "x" } };

    await expect(continuousEngagementService.getMyQuestions("c1")).rejects.toEqual({ message: "x" });
  });

  it("lê o progresso do ciclo", async () => {
    h.state.rpcResp = { data: [{ total: 10, answered: 4, pending: 6 }], error: null };

    const r = await continuousEngagementService.getProgress("c1");

    expect(h.state.rpcCalls[0]).toEqual({ nome: "get_engagement_cycle_progress", args: { p_cycle_id: "c1" } });
    expect(r).toEqual({ total: 10, answered: 4, pending: 6 });
  });

  it("progresso ausente vira zeros", async () => {
    h.state.rpcResp = { data: [], error: null };

    await expect(continuousEngagementService.getProgress("c1")).resolves.toEqual({ total: 0, answered: 0, pending: 0 });
  });

  it("envia a resposta embrulhada em value", async () => {
    h.state.rpcResp = { data: "a1", error: null };

    const r = await continuousEngagementService.submitAnswer({ cycleId: "c1", questionId: "q1", rawValue: 7, normalizedScore: 7 });

    expect(h.state.rpcCalls[0]).toEqual({
      nome: "submit_engagement_answer",
      args: { p_cycle_id: "c1", p_question_id: "q1", p_raw_value: { value: 7 }, p_normalized_score: 7, p_text_answer: undefined },
    });
    expect(r).toBe("a1");
  });

  it("resposta nula viaja como null", async () => {
    h.state.rpcResp = { data: "a2", error: null };

    await continuousEngagementService.submitAnswer({ cycleId: "c1", questionId: "q1", rawValue: null, normalizedScore: null });

    expect(h.state.rpcCalls[0].args.p_raw_value).toEqual({ value: null });
    expect(h.state.rpcCalls[0].args.p_normalized_score).toBeUndefined();
  });

  it("resposta textual é preservada", async () => {
    h.state.rpcResp = { data: "a3", error: null };

    await continuousEngagementService.submitAnswer({ cycleId: "c1", questionId: "q1", rawValue: "bom", normalizedScore: null, textAnswer: "  bom ambiente  " });

    expect(h.state.rpcCalls[0].args.p_text_answer).toBe("  bom ambiente  ");
  });

  it("erro ao registrar resposta propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: { message: "ciclo fechado" } };

    await expect(
      continuousEngagementService.submitAnswer({ cycleId: "c1", questionId: "q1", rawValue: 1, normalizedScore: 1 }),
    ).rejects.toEqual({ message: "ciclo fechado" });
    expect(String(h.state.logs[0][0])).toContain("resposta de engajamento");
  });
});
