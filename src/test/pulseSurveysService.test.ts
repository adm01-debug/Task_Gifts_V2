import { beforeEach, describe, expect, it, vi } from "vitest";
import { pulseSurveysService } from "@/services/pulseSurveysService";
import { PERGUNTAS_SUS } from "@/lib/sus";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], semFuncao: false, user: { id: "u1" } as any };
  const proxima = (tabela: string) => {
    const f = state.filas.get(tabela);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {
      then: (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err),
    };
    for (const op of ["select", "eq", "lte", "gte", "order", "limit", "insert", "update", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = async () => proxima(tabela);
    b.single = async () => proxima(tabela);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    auth: { getUser: () => Promise.resolve({ data: { user: state.user } }) },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    // As respostas do painel vem da funcao, que devolve so o conteudo de `answers`.
    rpc: async (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args], tabela: nome });
      if (state.semFuncao) return { data: null, error: { code: "PGRST202", message: "sem funcao" } };
      const r = proxima("pulse_responses");
      return { data: r.data?.map((l: any) => l.answers) ?? null, error: r.error };
    },
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, auth: db.auth, rpc: db.rpc } }));

const perguntas = [
  { id: "q1", question: "Como você está?", type: "rating" as const },
];

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.semFuncao = false;
  db.state.user = { id: "u1" };
});

describe("pulseSurveysService — sessão", () => {
  it("exige sessão nas operações de usuário", async () => {
    db.state.user = null;

    await expect(pulseSurveysService.getActiveSurveys()).rejects.toThrow("Sessão expirada");
    await expect(pulseSurveysService.getMySurveys()).rejects.toThrow("Sessão expirada");
    await expect(pulseSurveysService.submitResponse("s1", {})).rejects.toThrow("Sessão expirada");
    await expect(pulseSurveysService.createSurvey({ title: "T", questions: [], ends_at: "x" }))
      .rejects.toThrow("Sessão expirada");
    expect(db.state.calls).toHaveLength(0);
  });
});

describe("pulseSurveysService — listagem", () => {
  it("getActiveSurveys filtra vigência e marca quem já respondeu", async () => {
    db.ler("pulse_surveys", {
      data: [{ id: "s1", questions: perguntas }, { id: "s2", questions: perguntas }],
      error: null,
    });
    db.ler("pulse_responses", { data: [{ survey_id: "s2" }], error: null });

    const r = await pulseSurveysService.getActiveSurveys();

    expect(r[0].has_responded).toBe(false);
    expect(r[1].has_responded).toBe(true);
    const ps = db.tabela("pulse_surveys");
    expect(ps.find((c: any) => c.op === "eq").args).toEqual(["status", "active"]);
    expect(ps.some((c: any) => c.op === "lte")).toBe(true);
    expect(ps.some((c: any) => c.op === "gte")).toBe(true);
    expect(db.tabela("pulse_responses").find((c: any) => c.op === "eq").args).toEqual(["user_id", "u1"]);
  });

  it("getActiveSurveys devolve [] sem pesquisas e propaga erro", async () => {
    db.ler("pulse_surveys", { data: null, error: null });
    db.ler("pulse_responses", { data: null, error: null });
    await expect(pulseSurveysService.getActiveSurveys()).resolves.toEqual([]);

    db.ler("pulse_surveys", { data: null, error: new Error("rls") });
    await expect(pulseSurveysService.getActiveSurveys()).rejects.toThrow("rls");
  });

  it("getActiveSurveys tolera falha ao ler respostas", async () => {
    db.ler("pulse_surveys", { data: [{ id: "s1", questions: perguntas }], error: null });
    db.ler("pulse_responses", { data: null, error: new Error("offline") });

    const r = await pulseSurveysService.getActiveSurveys();

    expect(r[0].has_responded).toBe(false);
  });

  it("getMySurveys filtra pelo criador", async () => {
    db.ler("pulse_surveys", { data: [{ id: "s1", questions: perguntas }], error: null });

    const r = await pulseSurveysService.getMySurveys();

    expect(r).toHaveLength(1);
    expect(db.tabela("pulse_surveys").find((c: any) => c.op === "eq").args).toEqual(["created_by", "u1"]);
    expect(db.tabela("pulse_surveys").find((c: any) => c.op === "order").args[0]).toBe("created_at");
  });

  it("getMySurveys propaga erro", async () => {
    db.ler("pulse_surveys", { data: null, error: new Error("rls") });
    await expect(pulseSurveysService.getMySurveys()).rejects.toThrow("rls");
  });

  it("getSurvey devolve null quando não existe", async () => {
    db.ler("pulse_surveys", { data: null, error: null });
    await expect(pulseSurveysService.getSurvey("s1")).resolves.toBeNull();
  });

  it("getSurvey mapeia as perguntas", async () => {
    db.ler("pulse_surveys", { data: { id: "s1", questions: perguntas }, error: null });

    const r = await pulseSurveysService.getSurvey("s1");

    expect(r?.questions).toEqual(perguntas);
  });

  it("getSurvey propaga erro", async () => {
    db.ler("pulse_surveys", { data: null, error: new Error("boom") });
    await expect(pulseSurveysService.getSurvey("s1")).rejects.toThrow("boom");
  });
});

describe("pulseSurveysService — criação e resposta", () => {
  it("createSurvey aplica os defaults", async () => {
    db.ler("pulse_surveys", { data: { id: "s1", questions: perguntas }, error: null });

    await pulseSurveysService.createSurvey({ title: "Clima", questions: perguntas, ends_at: "2026-01-01" });

    const ins = db.tabela("pulse_surveys").find((c: any) => c.op === "insert").args[0];
    expect(ins).toMatchObject({
      title: "Clima", description: null, is_anonymous: true, department_id: null,
      created_by: "u1", status: "active", ends_at: "2026-01-01",
    });
    expect(typeof ins.starts_at).toBe("string");
  });

  it("createSurvey respeita o que foi informado", async () => {
    db.ler("pulse_surveys", { data: { id: "s1", questions: [] }, error: null });

    await pulseSurveysService.createSurvey({
      title: "T", description: "D", questions: [], is_anonymous: false,
      department_id: "dep1", starts_at: "2026-02-01", ends_at: "2026-02-02",
    });

    expect(db.tabela("pulse_surveys").find((c: any) => c.op === "insert").args[0]).toMatchObject({
      description: "D", is_anonymous: false, department_id: "dep1", starts_at: "2026-02-01",
    });
  });

  it("createSurvey propaga erro", async () => {
    db.ler("pulse_surveys", { data: null, error: new Error("duplicada") });
    await expect(pulseSurveysService.createSurvey({ title: "T", questions: [], ends_at: "x" }))
      .rejects.toThrow("duplicada");
  });

  it("submitResponse grava com o usuário da sessão", async () => {
    db.ler("pulse_responses", { data: { id: "r1", survey_id: "s1", answers: { q1: 5 } }, error: null });

    const r = await pulseSurveysService.submitResponse("s1", { q1: 5 });

    expect(r.id).toBe("r1");
    expect(db.tabela("pulse_responses").find((c: any) => c.op === "insert").args[0])
      .toEqual({ survey_id: "s1", user_id: "u1", answers: { q1: 5 } });
  });

  it("submitResponse propaga erro (duplicidade)", async () => {
    db.ler("pulse_responses", { data: null, error: new Error("duplicate key") });
    await expect(pulseSurveysService.submitResponse("s1", {})).rejects.toThrow("duplicate key");
  });
});

describe("pulseSurveysService — análise", () => {
  const perguntasMistas = [
    { id: "r1", question: "Nota?", type: "rating" as const },
    { id: "n1", question: "Recomendaria?", type: "nps" as const },
    { id: "s1", question: "Setor?", type: "select" as const, options: ["A", "B"] },
    { id: "t1", question: "Comentário?", type: "text" as const },
  ];

  it("calcula média de rating, distribuição do select e NPS", async () => {
    db.ler("pulse_surveys", { data: { questions: perguntasMistas }, error: null });
    db.ler("pulse_responses", {
      data: [
        { answers: { r1: 4, n1: 10, s1: "A", t1: "ok" } },
        { answers: { r1: 2, n1: 5, s1: "B" } },
        { answers: { r1: 3, n1: 9, s1: "A" } },
        { answers: { r1: 5, n1: 7, s1: "A" } },
      ],
      error: null,
    });

    const a = await pulseSurveysService.getSurveyAnalytics("s1");

    expect(a.total_responses).toBe(4);
    expect(a.question_stats.r1.average).toBe(3.5);
    expect(a.average_ratings.r1).toBe(3.5);
    expect(a.question_stats.s1.distribution).toEqual({ A: 3, B: 1 });
    expect(a.question_stats.t1.responses).toBe(1);
    // 9 e 10 = promotores (2), 5 = detrator (1), 7 = neutro -> (2-1)/4 = 25.
    expect(a.nps_score).toBe(25);
  });

  it("ignora respostas não numéricas no rating", async () => {
    db.ler("pulse_surveys", { data: { questions: perguntasMistas }, error: null });
    db.ler("pulse_responses", { data: [{ answers: { r1: "texto" } }], error: null });

    const a = await pulseSurveysService.getSurveyAnalytics("s1");

    expect(a.question_stats.r1.average).toBeUndefined();
    expect(a.average_ratings.r1).toBeUndefined();
    expect(a.nps_score).toBeUndefined();
  });

  it("não divide por zero quando não há respostas", async () => {
    db.ler("pulse_surveys", { data: { questions: perguntasMistas }, error: null });
    db.ler("pulse_responses", { data: null, error: null });

    const a = await pulseSurveysService.getSurveyAnalytics("s1");

    expect(a.total_responses).toBe(0);
    expect(a.nps_score).toBeUndefined();
    expect(a.sus_scores).toBeUndefined();
  });

  it("nao le a tabela de respostas: o autor nem chega ao navegador", async () => {
    db.ler("pulse_surveys", { data: { questions: perguntasMistas }, error: null });
    db.ler("pulse_responses", { data: [{ answers: { r1: 4 } }], error: null });

    const a = await pulseSurveysService.getSurveyAnalytics("s1");

    expect(a.total_responses).toBe(1);
    expect(db.tabela("pulse_respostas_sem_autor")[0].args[1]).toEqual({ p_survey_id: "s1" });
    expect(db.tabela("pulse_responses")).toHaveLength(0);
  });

  it("sem a funcao no banco, o painel continua pela leitura antiga", async () => {
    db.state.semFuncao = true;
    db.ler("pulse_surveys", { data: { questions: perguntasMistas }, error: null });
    db.ler("pulse_responses", { data: [{ answers: { r1: 4 } }, { answers: { r1: 2 } }], error: null });

    expect((await pulseSurveysService.getSurveyAnalytics("s1")).average_ratings.r1).toBe(3);
  });

  it("erro na leitura aparece, em vez de virar zero respostas", async () => {
    db.ler("pulse_surveys", { data: { questions: perguntasMistas }, error: null });
    db.ler("pulse_responses", { data: null, error: { code: "42501", message: "sem permissao" } });

    await expect(pulseSurveysService.getSurveyAnalytics("s1")).rejects.toMatchObject({ code: "42501" });
  });

  it("tolera pesquisa inexistente", async () => {
    db.ler("pulse_surveys", { data: null, error: null });
    db.ler("pulse_responses", { data: [], error: null });

    const a = await pulseSurveysService.getSurveyAnalytics("s1");

    expect(a.question_stats).toEqual({});
    expect(a.total_responses).toBe(0);
  });

  it("reconhece o SUS pela ordem oficial e calcula as notas", async () => {
    const susQuestions = PERGUNTAS_SUS.map((q, i) => ({ id: `q${i}`, question: q, type: "rating" as const }));
    db.ler("pulse_surveys", { data: { questions: susQuestions }, error: null });
    const todas5 = Object.fromEntries(susQuestions.map((q) => [q.id, 5]));
    const todas1 = Object.fromEntries(susQuestions.map((q) => [q.id, 1]));
    db.ler("pulse_responses", { data: [{ answers: todas5 }, { answers: todas1 }], error: null });

    const a = await pulseSurveysService.getSurveyAnalytics("s1");

    expect(a.sus_scores).toEqual([50, 50]);
  });

  it("não marca como SUS quando as perguntas estão fora de ordem", async () => {
    const susQuestions = [...PERGUNTAS_SUS].reverse().map((q, i) => ({ id: `q${i}`, question: q, type: "rating" as const }));
    db.ler("pulse_surveys", { data: { questions: susQuestions }, error: null });
    db.ler("pulse_responses", { data: [{ answers: {} }], error: null });

    const a = await pulseSurveysService.getSurveyAnalytics("s1");

    expect(a.sus_scores).toBeUndefined();
  });
});

describe("pulseSurveysService — gestão", () => {
  it("closeSurvey grava o status fechado", async () => {
    db.ler("pulse_surveys", { data: null, error: null });

    await pulseSurveysService.closeSurvey("s1");

    expect(db.tabela("pulse_surveys").find((c: any) => c.op === "update").args[0]).toEqual({ status: "closed" });
    expect(db.tabela("pulse_surveys").find((c: any) => c.op === "eq").args).toEqual(["id", "s1"]);
  });

  it("closeSurvey propaga erro", async () => {
    db.ler("pulse_surveys", { data: null, error: new Error("sem permissao") });
    await expect(pulseSurveysService.closeSurvey("s1")).rejects.toThrow("sem permissao");
  });

  it("deleteSurvey chama delete e propaga erro", async () => {
    db.ler("pulse_surveys", { data: null, error: null });
    await expect(pulseSurveysService.deleteSurvey("s1")).resolves.toBeUndefined();
    expect(db.tabela("pulse_surveys").some((c: any) => c.op === "delete")).toBe(true);

    db.ler("pulse_surveys", { data: null, error: new Error("fk") });
    await expect(pulseSurveysService.deleteSurvey("s1")).rejects.toThrow("fk");
  });

  it("updateSurvey repassa só os campos informados", async () => {
    db.ler("pulse_surveys", { data: null, error: null });

    await pulseSurveysService.updateSurvey("s1", { title: "Novo título" });

    expect(db.tabela("pulse_surveys").find((c: any) => c.op === "update").args[0]).toEqual({ title: "Novo título" });
  });

  it("updateSurvey propaga erro", async () => {
    db.ler("pulse_surveys", { data: null, error: new Error("boom") });
    await expect(pulseSurveysService.updateSurvey("s1", { status: "draft" })).rejects.toThrow("boom");
  });
});
