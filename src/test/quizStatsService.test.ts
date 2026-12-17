import { beforeEach, describe, expect, it, vi } from "vitest";

type Res = { data: unknown; error: unknown };
const ok = (data: unknown): Res => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = { rows: new Map<string, unknown>(), rpc: new Map<string, unknown>(), inserted: [] as unknown[], rpcCalls: [] as { fn: string; args: unknown }[] };
  const builder = (table: string) => {
    const b = {
      select: () => b,
      eq: () => b,
      order: () => b,
      limit: () => b,
      insert: (payload: unknown) => {
        state.inserted.push({ table, payload });
        return b;
      },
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
    reset: () => { state.rows.clear(); state.rpc.clear(); state.inserted.length = 0; state.rpcCalls.length = 0; },
    from: vi.fn((t: string) => builder(t)),
    rpc: vi.fn(async (fn: string, args?: unknown) => {
      state.rpcCalls.push({ fn, args });
      return state.rpc.get(fn) ?? ok(null);
    }),
    user: { current: { id: "u1" } as { id: string } | null },
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: db.from,
    rpc: db.rpc,
    auth: { getUser: async () => ({ data: { user: db.user.current } }) },
  },
}));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const { quizStatsService } = await import("@/services/quizStatsService");

describe("quizStatsService", () => {
  beforeEach(() => {
    db.reset();
    db.user.current = { id: "u1" };
  });

  it("não grava resposta sem sessão", async () => {
    db.user.current = null;
    await expect(
      quizStatsService.recordAnswer({ question_id: "q1" }),
    ).resolves.toBeNull();
    expect(db.state.rpcCalls).toEqual([]);
  });

  it("grava pela RPC que decide o acerto no servidor, sem mandar is_correct", async () => {
    db.setRpc("quiz_registrar_resposta", ok({ id: "a1", is_correct: true }));
    await quizStatsService.recordAnswer({ question_id: "q1", selected_option_id: "o2", time_spent_ms: 4200 });
    expect(db.state.rpcCalls).toEqual([{
      fn: "quiz_registrar_resposta",
      args: { p_question_id: "q1", p_option_id: "o2", p_time_spent_ms: 4200 },
    }]);
    expect(db.state.inserted).toEqual([]);
  });

  it("grava o tempo como zero quando não informado e a opção como nula", async () => {
    db.setRpc("quiz_registrar_resposta", ok({ id: "a1", is_correct: false }));
    await quizStatsService.recordAnswer({ question_id: "q1" });
    expect(db.state.rpcCalls[0].args).toEqual({
      p_question_id: "q1", p_option_id: null, p_time_spent_ms: 0,
    });
  });

  it("devolve null em vez de estourar quando a gravação falha", async () => {
    db.setRpc("quiz_registrar_resposta", { data: null, error: { message: "sessao ausente" } });
    await expect(quizStatsService.recordAnswer({ question_id: "q1", selected_option_id: "o1" })).resolves.toBeNull();
  });

  it("converte os números do banco em número mesmo vindo como texto", async () => {
    db.setRpc("get_quiz_category_stats", ok([
      { category: "Segurança", total_answers: "10", correct_answers: "7", accuracy_rate: "70", avg_time_ms: "1200", question_count: "5" },
    ]));
    const [linha] = await quizStatsService.getCategoryStats();
    expect(linha).toEqual({
      category: "Segurança", total_answers: 10, correct_answers: 7, accuracy_rate: 70, avg_time_ms: 1200, question_count: 5,
    });
  });

  it("usa zero no lugar de nulo/indefinido nas estatísticas por categoria", async () => {
    db.setRpc("get_quiz_category_stats", ok([{ category: "X" }]));
    const [linha] = await quizStatsService.getCategoryStats();
    expect(linha).toMatchObject({ total_answers: 0, correct_answers: 0, accuracy_rate: 0 });
  });

  it("devolve lista vazia quando a RPC de categoria falha", async () => {
    db.setRpc("get_quiz_category_stats", { data: null, error: { message: "x" } });
    await expect(quizStatsService.getCategoryStats()).resolves.toEqual([]);
  });

  it("calcula a taxa de acerto da questão arredondada", async () => {
    db.set("quiz_answers", ok([{ is_correct: true }, { is_correct: true }, { is_correct: false }]));
    await expect(quizStatsService.getQuestionStats("q1")).resolves.toEqual({ total: 3, correct: 2, rate: 67 });
  });

  it("não divide por zero quando a questão nunca foi respondida", async () => {
    db.set("quiz_answers", ok([]));
    await expect(quizStatsService.getQuestionStats("q1")).resolves.toEqual({ total: 0, correct: 0, rate: 0 });
  });

  it("devolve zeros quando a consulta da questão falha", async () => {
    db.set("quiz_answers", { data: null, error: { message: "x" } });
    await expect(quizStatsService.getQuestionStats("q1")).resolves.toEqual({ total: 0, correct: 0, rate: 0 });
  });
});