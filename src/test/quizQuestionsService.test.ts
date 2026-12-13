import { beforeEach, describe, expect, it, vi } from "vitest";
import { getQuizLifeline, quizPlayService, quizQuestionsService } from "@/services/quizQuestionsService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], rpcRes: { data: null, error: null }, user: { id: "u1" } as any };
  const responder = (chave: string) => {
    const fila = state.filas.get(chave);
    if (fila && fila.length > 0) return fila.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "order", "limit", "insert", "update", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = async () => responder(tabela);
    b.single = async () => responder(tabela);
    b.then = (ok: any, err: any) => Promise.resolve(responder(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args] });
      return Promise.resolve(state.rpcRes);
    },
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc, auth: db.auth } }));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.rpcRes = { data: null, error: null };
  db.state.user = { id: "u1" };
});

describe("quizQuestionsService", () => {
  it("getQuestions aplica todos os filtros recebidos", async () => {
    db.ler("quiz_questions", { data: null, error: null });

    await expect(quizQuestionsService.getQuestions({
      quiz_type: "seguranca", department_id: "d1", is_active: true,
    })).resolves.toEqual([]);

    const eqs = db.state.calls.filter((c: any) => c.op === "eq").map((c: any) => c.args);
    expect(eqs).toEqual([["quiz_type", "seguranca"], ["department_id", "d1"], ["is_active", true]]);
  });

  it("getQuestions sem filtro não aplica eq", async () => {
    db.ler("quiz_questions", { data: [{ id: "q1" }], error: null });

    const r = await quizQuestionsService.getQuestions();

    expect(r).toHaveLength(1);
    expect(db.state.calls.some((c: any) => c.op === "eq")).toBe(false);
  });

  it("getQuestions respeita is_active false (não trata como ausência)", async () => {
    db.ler("quiz_questions", { data: [], error: null });

    await quizQuestionsService.getQuestions({ is_active: false });

    expect(db.state.calls.find((c: any) => c.op === "eq").args).toEqual(["is_active", false]);
  });

  it("getQuestions propaga erro", async () => {
    db.ler("quiz_questions", { data: null, error: new Error("negado") });
    await expect(quizQuestionsService.getQuestions()).rejects.toThrow("negado");
  });

  it("getQuestionWithOptions devolve null quando a pergunta não existe", async () => {
    db.ler("quiz_questions", { data: null, error: null });

    await expect(quizQuestionsService.getQuestionWithOptions("q1")).resolves.toBeNull();
    expect(db.state.calls.some((c: any) => c.tabela === "quiz_options")).toBe(false);
  });

  it("getQuestionWithOptions junta as alternativas ordenadas", async () => {
    db.ler("quiz_questions", { data: { id: "q1", question: "?" }, error: null });
    db.ler("quiz_options", { data: [{ id: "o1", order_index: 0 }], error: null });

    const r = await quizQuestionsService.getQuestionWithOptions("q1");

    expect(r?.options).toHaveLength(1);
    expect(db.state.calls.find((c: any) => c.tabela === "quiz_options" && c.op === "order").args).toEqual(["order_index"]);
  });

  it("getQuestionWithOptions devolve options [] quando não há alternativas", async () => {
    db.ler("quiz_questions", { data: { id: "q1" }, error: null });
    db.ler("quiz_options", { data: null, error: null });

    await expect(quizQuestionsService.getQuestionWithOptions("q1")).resolves.toMatchObject({ options: [] });
  });

  it("getQuestionsWithOptions devolve [] sem perguntas", async () => {
    db.ler("quiz_questions", { data: [], error: null });

    await expect(quizQuestionsService.getQuestionsWithOptions()).resolves.toEqual([]);
    expect(db.state.calls.some((c: any) => c.tabela === "quiz_options")).toBe(false);
  });

  it("getQuestionsWithOptions agrupa alternativas por pergunta", async () => {
    db.ler("quiz_questions", { data: [{ id: "q1" }, { id: "q2" }], error: null });
    db.ler("quiz_options", {
      data: [
        { id: "o1", question_id: "q1" },
        { id: "o2", question_id: "q2" },
        { id: "o3", question_id: "q1" },
      ],
      error: null,
    });

    const r = await quizQuestionsService.getQuestionsWithOptions({ limit: 2 });

    expect(r[0].options).toHaveLength(2);
    expect(r[1].options).toHaveLength(1);
    expect(db.state.calls.find((c: any) => c.tabela === "quiz_options" && c.op === "in").args)
      .toEqual(["question_id", ["q1", "q2"]]);
  });

  it("getQuestionsWithOptions não pede is_correct ao banco (gabarito fechado)", async () => {
    db.ler("quiz_questions", { data: [{ id: "q1" }], error: null });
    db.ler("quiz_options", { data: [{ id: "o1", question_id: "q1", text: "A" }], error: null });

    await quizQuestionsService.getQuestionsWithOptions();

    const sel = db.state.calls.find((c: any) => c.tabela === "quiz_options" && c.op === "select");
    expect(sel.args[0]).not.toContain("is_correct");
    expect(sel.args[0]).not.toBe("*");
  });

  it("getQuestionsWithOptions aplica o gabarito vindo de get_quiz_options_admin", async () => {
    db.ler("quiz_questions", { data: [{ id: "q1" }], error: null });
    db.ler("quiz_options", {
      data: [
        { id: "o1", question_id: "q1", text: "Certa" },
        { id: "o2", question_id: "q1", text: "Errada" },
      ],
      error: null,
    });
    db.state.rpcRes = {
      data: [{ id: "o1", is_correct: true }, { id: "o2", is_correct: false }],
      error: null,
    };

    const r = await quizQuestionsService.getQuestionsWithOptions();

    const chamada = db.state.calls.find((c: any) => c.op === "rpc");
    expect(chamada.args).toEqual(["get_quiz_options_admin", { p_question_ids: ["q1"] }]);
    expect(r[0].options?.map(o => [o.id, o.is_correct])).toEqual([["o1", true], ["o2", false]]);
  });

  it("getQuestionWithOptions segue sem gabarito quando a RPC nega (não-admin)", async () => {
    db.ler("quiz_questions", { data: { id: "q1" }, error: null });
    db.ler("quiz_options", { data: [{ id: "o1", question_id: "q1", text: "A" }], error: null });
    db.state.rpcRes = { data: null, error: new Error("Sem permissão") };

    const r = await quizQuestionsService.getQuestionWithOptions("q1");

    expect(r?.options).toHaveLength(1);
    expect(r?.options?.[0].is_correct).toBe(false);
  });

  it("createQuestion exige sessão", async () => {
    db.state.user = null;
    await expect(quizQuestionsService.createQuestion({ quiz_type: "x", question: "?" } as any))
      .rejects.toThrow("Sessão expirada");
  });

  it("createQuestion grava defaults e a ordem das alternativas", async () => {
    db.ler("quiz_questions", { data: { id: "q1" }, error: null });
    db.ler("quiz_options", { data: null, error: null });

    await quizQuestionsService.createQuestion({
      quiz_type: "seguranca",
      question: "Qual EPI?",
      options: [
        { text: "Luva", is_correct: true },
        { text: "Nada", is_correct: false },
      ],
    } as any);

    const ins = db.state.calls.find((c: any) => c.tabela === "quiz_questions" && c.op === "insert");
    expect(ins.args[0]).toMatchObject({ points: 100, difficulty: "easy", created_by: "u1" });

    const opts = db.state.calls.find((c: any) => c.tabela === "quiz_options" && c.op === "insert");
    expect(opts.args[0]).toEqual([
      { question_id: "q1", text: "Luva", is_correct: true, order_index: 0 },
      { question_id: "q1", text: "Nada", is_correct: false, order_index: 1 },
    ]);
  });

  it("createQuestion sem alternativas não toca quiz_options", async () => {
    db.ler("quiz_questions", { data: { id: "q1" }, error: null });

    await quizQuestionsService.createQuestion({ quiz_type: "x", question: "?" } as any);

    expect(db.state.calls.some((c: any) => c.tabela === "quiz_options")).toBe(false);
  });

  it("createQuestion propaga erro do insert da pergunta", async () => {
    db.ler("quiz_questions", { data: null, error: new Error("rls") });
    await expect(quizQuestionsService.createQuestion({ quiz_type: "x", question: "?" } as any)).rejects.toThrow("rls");
  });

  it("updateQuestion envia só os campos informados", async () => {
    db.ler("quiz_questions", { data: { id: "q1" }, error: null });

    await quizQuestionsService.updateQuestion("q1", { points: 200, is_active: false });

    expect(db.state.calls.find((c: any) => c.op === "update").args[0]).toEqual({ points: 200, is_active: false });
  });

  it("updateQuestion substitui as alternativas quando enviadas", async () => {
    db.ler("quiz_questions", { data: { id: "q1" }, error: null });
    db.ler("quiz_options", { data: null, error: null }, { data: null, error: null });

    await quizQuestionsService.updateQuestion("q1", {
      options: [{ text: "A", is_correct: true }],
    } as any);

    expect(db.state.calls.some((c: any) => c.tabela === "quiz_options" && c.op === "delete")).toBe(true);
    const ins = db.state.calls.find((c: any) => c.tabela === "quiz_options" && c.op === "insert");
    expect(ins.args[0]).toEqual([{ question_id: "q1", text: "A", is_correct: true, order_index: 0 }]);
  });

  it("updateQuestion lança quando a pergunta não existe", async () => {
    db.ler("quiz_questions", { data: null, error: null });
    await expect(quizQuestionsService.updateQuestion("q1", { points: 1 })).rejects.toThrow("Questão não encontrada.");
  });

  it("deleteQuestion e toggleActive propagam erro", async () => {
    db.ler("quiz_questions", { data: null, error: new Error("sem permissão") });
    await expect(quizQuestionsService.deleteQuestion("q1")).rejects.toThrow("sem permissão");

    db.ler("quiz_questions", { data: null, error: new Error("sem permissão") });
    await expect(quizQuestionsService.toggleActive("q1", true)).rejects.toThrow("sem permissão");
  });

  it("toggleActive grava o novo estado", async () => {
    db.ler("quiz_questions", { data: null, error: null });
    await quizQuestionsService.toggleActive("q1", false);
    expect(db.state.calls.find((c: any) => c.op === "update").args[0]).toEqual({ is_active: false });
  });
});

describe("quizPlayService", () => {
  it("getPlaySet normaliza options ausentes", async () => {
    db.state.rpcRes = { data: [{ id: "q1" }, { id: "q2", options: [{ id: "o1" }] }], error: null };

    const r = await quizPlayService.getPlaySet("seguranca", 5);

    expect(r[0].options).toEqual([]);
    expect(r[1].options).toHaveLength(1);
    expect(db.state.calls.find((c: any) => c.op === "rpc").args)
      .toEqual(["get_quiz_play_set", { p_quiz_type: "seguranca", p_limit: 5 }]);
  });

  it("getPlaySet devolve [] com data null", async () => {
    db.state.rpcRes = { data: null, error: null };
    await expect(quizPlayService.getPlaySet("x")).resolves.toEqual([]);
  });

  it("getPlaySet propaga erro da RPC", async () => {
    db.state.rpcRes = { data: null, error: new Error("rpc") };
    await expect(quizPlayService.getPlaySet("x")).rejects.toThrow("rpc");
  });

  it("gradeAnswer chama a RPC de correção com os ids e sem tempo quando não informado", async () => {
    db.state.rpcRes = { data: { is_correct: true, correct_option_id: "o1", explanation: null }, error: null };

    const r = await quizPlayService.gradeAnswer("q1", "o1");

    expect(r.is_correct).toBe(true);
    expect(db.state.calls.find((c: any) => c.op === "rpc").args)
      .toEqual(["grade_quiz_answer", { p_question_id: "q1", p_option_id: "o1", p_time_spent_ms: null }]);
  });

  it("gradeAnswer manda o tempo da resposta na mesma chamada (o insert direto saiu)", async () => {
    db.state.rpcRes = { data: { is_correct: false, correct_option_id: "o2", explanation: "x" }, error: null };

    await quizPlayService.gradeAnswer("q1", "o1", 4200);

    expect(db.state.calls.find((c: any) => c.op === "rpc").args)
      .toEqual(["grade_quiz_answer", { p_question_id: "q1", p_option_id: "o1", p_time_spent_ms: 4200 }]);
  });

  it("fiftyFifty devolve [] quando a RPC não retorna nada", async () => {
    db.state.rpcRes = { data: null, error: null };
    await expect(quizPlayService.fiftyFifty("q1")).resolves.toEqual([]);
  });

  it("fiftyFifty devolve as alternativas eliminadas", async () => {
    db.state.rpcRes = { data: ["o2", "o3"], error: null };
    await expect(quizPlayService.fiftyFifty("q1")).resolves.toEqual(["o2", "o3"]);
  });
});

describe("getQuizLifeline", () => {
  it("encaminha o tipo de ajuda para a RPC", async () => {
    db.state.rpcRes = { data: { suggested_option_id: "o1", confidence: 0.8 }, error: null };

    const r = await getQuizLifeline("q1", "phone");

    expect(r.confidence).toBe(0.8);
    expect(db.state.calls.find((c: any) => c.op === "rpc").args)
      .toEqual(["get_quiz_lifeline", { p_question_id: "q1", p_kind: "phone" }]);
  });

  it("devolve objeto vazio quando a RPC não retorna dado", async () => {
    db.state.rpcRes = { data: null, error: null };
    await expect(getQuizLifeline("q1", "audience")).resolves.toEqual({});
  });

  it("propaga erro da RPC", async () => {
    db.state.rpcRes = { data: null, error: new Error("ajuda indisponível") };
    await expect(getQuizLifeline("q1", "audience")).rejects.toThrow("ajuda indisponível");
  });
});
