import { beforeEach, describe, expect, it, vi } from "vitest";
import { enpsService } from "@/services/enpsService";

const db = vi.hoisted(() => {
  const state: any = { porTabela: new Map<string, any>(), rpcs: new Map<string, any>(), calls: [] as any[] };
  const resposta = (t: string) => state.porTabela.get(t) ?? { data: [], error: null, count: null };

  const make = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "lte", "gte", "in", "is", "order", "limit", "update", "delete", "insert", "single"]) {
      b[op] = (...a: any[]) => {
        state.calls.push({ op, args: a, tabela });
        if (op === "single") return Promise.resolve(resposta(tabela));
        return b;
      };
    }
    b.maybeSingle = () => {
      state.calls.push({ op: "maybeSingle", args: [], tabela });
      return Promise.resolve(resposta(tabela));
    };
    b.then = (ok: any, err: any) => Promise.resolve(resposta(tabela)).then(ok, err);
    return b;
  };

  return {
    state,
    from: (t: string) => make(t),
    rpc: (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args] });
      return Promise.resolve(state.rpcs.get(nome) ?? { data: null, error: null });
    },
    definir: (t: string, r: any) => state.porTabela.set(t, r),
    definirRpc: (n: string, r: any) => state.rpcs.set(n, r),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));

beforeEach(() => {
  db.state.porTabela.clear();
  db.state.rpcs.clear();
  db.state.calls.length = 0;
});

const chamadas = (tabela: string, op: string) =>
  db.state.calls.filter((c: any) => c.tabela === tabela && c.op === op).map((c: any) => c.args);

describe("enpsService.getSurveys", () => {
  it("anexa contagem de respostas e nota de cada pesquisa", async () => {
    db.definir("enps_surveys", { data: [{ id: "s1" }], error: null });
    db.definirRpc("enps_respostas", { data: Array(8).fill({ score: 10 }), error: null });
    db.definirRpc("calculate_enps_score", { data: 42, error: null });

    const [s] = await enpsService.getSurveys();

    expect(s).toMatchObject({ id: "s1", response_count: 8, enps_score: 42 });
  });

  it("contagem ausente vira zero", async () => {
    db.definir("enps_surveys", { data: [{ id: "s1" }], error: null });
    db.definirRpc("enps_respostas", { data: null, error: null });
    db.definirRpc("calculate_enps_score", { data: null, error: null });

    const [s] = await enpsService.getSurveys();

    expect(s.response_count).toBe(0);
    expect(s.enps_score).toBeNull();
  });

  it("conta pela função que não traz o autor, sem ler a tabela", async () => {
    db.definir("enps_surveys", { data: [{ id: "s1" }], error: null });

    await enpsService.getSurveys();

    expect(db.state.calls).toContainEqual({ op: "rpc", args: ["enps_respostas", { p_survey_id: "s1" }] });
    expect(chamadas("enps_responses", "select")).toHaveLength(0);
  });

  it("ordena do mais recente e filtra por status quando informado", async () => {
    db.definir("enps_surveys", { data: [], error: null });

    await enpsService.getSurveys("active");

    expect(chamadas("enps_surveys", "order")).toEqual([["created_at", { ascending: false }]]);
    expect(chamadas("enps_surveys", "eq")).toEqual([["status", "active"]]);
  });

  it("sem status não filtra", async () => {
    db.definir("enps_surveys", { data: [], error: null });

    await enpsService.getSurveys();

    expect(chamadas("enps_surveys", "eq")).toHaveLength(0);
  });

  it("lista nula vira lista vazia", async () => {
    db.definir("enps_surveys", { data: null, error: null });

    await expect(enpsService.getSurveys()).resolves.toEqual([]);
  });

  it("relança erro da listagem", async () => {
    db.definir("enps_surveys", { data: null, error: { message: "rls" } });

    await expect(enpsService.getSurveys()).rejects.toEqual({ message: "rls" });
  });
});

describe("enpsService.getSurvey", () => {
  it("busca pela chave primária", async () => {
    db.definir("enps_surveys", { data: { id: "s1", title: "Clima" }, error: null });

    await expect(enpsService.getSurvey(" s1".trim())).resolves.toMatchObject({ id: "s1" });
    expect(chamadas("enps_surveys", "eq")).toEqual([["id", "s1"]]);
  });

  it("pesquisa inexistente vira erro explícito", async () => {
    db.definir("enps_surveys", { data: null, error: null });

    await expect(enpsService.getSurvey("s9")).rejects.toThrow("Pesquisa não encontrada.");
  });

  it("erro do banco é relançado", async () => {
    db.definir("enps_surveys", { data: null, error: { message: "x" } });

    await expect(enpsService.getSurvey("s1")).rejects.toEqual({ message: "x" });
  });
});

describe("enpsService.createSurvey", () => {
  it("grava e devolve a pesquisa criada", async () => {
    db.definir("enps_surveys", { data: { id: "s1" }, error: null });

    const r = await enpsService.createSurvey({ title: "Clima", created_by: "u1", ends_at: "2026-12-31" });

    expect(r).toEqual({ id: "s1" });
    expect(chamadas("enps_surveys", "insert")[0][0]).toMatchObject({ title: "Clima", created_by: "u1" });
  });

  it("relança erro do banco", async () => {
    db.definir("enps_surveys", { data: null, error: { message: "dup" } });

    await expect(
      enpsService.createSurvey({ title: "x", created_by: "u1", ends_at: "2026-12-31" }),
    ).rejects.toEqual({ message: "dup" });
  });
});

describe("enpsService.updateSurvey", () => {
  it("descarta campos derivados e carimba updated_at", async () => {
    db.definir("enps_surveys", { data: { id: "s1" }, error: null });

    await enpsService.updateSurvey("s1", {
      title: "Novo",
      departments: { name: "RH" },
      response_count: 10,
      enps_score: 50,
    } as any);

    const payload = chamadas("enps_surveys", "update")[0][0];
    expect(payload.title).toBe("Novo");
    expect(payload.departments).toBeUndefined();
    expect(payload.response_count).toBeUndefined();
    expect(payload.enps_score).toBeUndefined();
    expect(typeof payload.updated_at).toBe("string");
  });

  it("filtra pelo id", async () => {
    db.definir("enps_surveys", { data: { id: "s1" }, error: null });

    await enpsService.updateSurvey("s1", { title: "x" });

    expect(chamadas("enps_surveys", "eq")).toEqual([["id", "s1"]]);
  });

  it("relança erro do banco", async () => {
    db.definir("enps_surveys", { data: null, error: { message: "x" } });

    await expect(enpsService.updateSurvey("s1", { title: "x" })).rejects.toEqual({ message: "x" });
  });
});

describe("enpsService.deleteSurvey", () => {
  it("apaga pela chave primária", async () => {
    db.definir("enps_surveys", { data: null, error: null });

    await enpsService.deleteSurvey("s1");

    expect(chamadas("enps_surveys", "delete")).toHaveLength(1);
    expect(chamadas("enps_surveys", "eq")).toEqual([["id", "s1"]]);
  });

  it("relança erro do banco", async () => {
    db.definir("enps_surveys", { data: null, error: { message: "fk" } });

    await expect(enpsService.deleteSurvey("s1")).rejects.toEqual({ message: "fk" });
  });
});

describe("enpsService.getResponses", () => {
  const semFuncao = () =>
    db.definirRpc("enps_respostas", { data: null, error: { code: "PGRST202", message: "sem funcao" } });

  it("devolve o que a função entrega, sem ler a tabela", async () => {
    db.definirRpc("enps_respostas", { data: [{ score: 9 }], error: null });

    await expect(enpsService.getResponses("s1")).resolves.toEqual([{ score: 9 }]);
    expect(chamadas("enps_responses", "select")).toHaveLength(0);
  });

  it("sem a função no banco lê a tabela, mas nunca pede o autor", async () => {
    semFuncao();
    db.definir("enps_responses", { data: [{ score: 9 }], error: null });

    await expect(enpsService.getResponses("s1")).resolves.toEqual([{ score: 9 }]);
    expect(chamadas("enps_responses", "eq")).toEqual([["survey_id", "s1"]]);
    expect(chamadas("enps_responses", "order")).toEqual([["created_at", { ascending: false }]]);
    expect(chamadas("enps_responses", "select")[0][0]).not.toMatch(/user_id|\*/);
  });

  it("relança erro da função e da leitura antiga", async () => {
    db.definirRpc("enps_respostas", { data: null, error: { code: "42501", message: "x" } });
    await expect(enpsService.getResponses("s1")).rejects.toMatchObject({ code: "42501" });

    semFuncao();
    db.definir("enps_responses", { data: null, error: { message: "y" } });
    await expect(enpsService.getResponses("s1")).rejects.toEqual({ message: "y" });
  });
});

describe("enpsService.submitResponse", () => {
  it("grava a resposta e devolve o registro", async () => {
    db.definir("enps_responses", { data: { id: "r1" }, error: null });

    const r = await enpsService.submitResponse({ survey_id: "s1", user_id: "u1", score: 9 });

    expect(r).toEqual({ id: "r1" });
    expect(chamadas("enps_responses", "insert")[0][0]).toEqual({ survey_id: "s1", user_id: "u1", score: 9 });
  });

  it("relança erro do banco", async () => {
    db.definir("enps_responses", { data: null, error: { message: "dup" } });

    await expect(enpsService.submitResponse({ survey_id: "s1", user_id: "u1", score: 9 })).rejects.toEqual({
      message: "dup",
    });
  });
});

describe("enpsService.hasResponded", () => {
  it("verdadeiro quando já existe resposta do usuário", async () => {
    db.definir("enps_responses", { data: { id: "r1" }, error: null });

    await expect(enpsService.hasResponded("s1", "u1")).resolves.toBe(true);
    expect(chamadas("enps_responses", "eq")).toEqual([
      ["survey_id", "s1"],
      ["user_id", "u1"],
    ]);
  });

  it("falso sem resposta", async () => {
    db.definir("enps_responses", { data: null, error: null });

    await expect(enpsService.hasResponded("s1", "u1")).resolves.toBe(false);
  });

  it("relança erro do banco", async () => {
    db.definir("enps_responses", { data: null, error: { message: "x" } });

    await expect(enpsService.hasResponded("s1", "u1")).rejects.toEqual({ message: "x" });
  });
});

describe("enpsService.getSurveyStats", () => {
  const comRespostas = (categories: string[]) =>
    db.definirRpc("enps_respostas", { data: categories.map((category) => ({ score: 10, category })), error: null });

  it("calcula a nota como %promotores - %detratores", async () => {
    comRespostas(["promoter", "promoter", "passive", "detractor"]);

    const s = await enpsService.getSurveyStats("s1");

    expect(s.promoters).toBe(2);
    expect(s.passives).toBe(1);
    expect(s.detractors).toBe(1);
    expect(s.total).toBe(4);
    expect(s.score).toBe(25); // (2-1)/4
    expect(s.promoterPercent).toBe(50);
    expect(s.detractorPercent).toBe(25);
  });

  it("nota negativa quando há mais detratores que promotores", async () => {
    comRespostas(["detractor", "detractor", "detractor", "promoter"]);

    const s = await enpsService.getSurveyStats("s1");

    expect(s.score).toBe(-50);
  });

  it("sem respostas tudo é zero", async () => {
    db.definirRpc("enps_respostas", { data: [], error: null });

    await expect(enpsService.getSurveyStats("s1")).resolves.toEqual({
      promoters: 0,
      passives: 0,
      detractors: 0,
      total: 0,
      score: 0,
      promoterPercent: 0,
      passivePercent: 0,
      detractorPercent: 0,
    });
  });

  it("arredonda as porcentagens", async () => {
    comRespostas(["promoter", "passive", "passive"]);

    const s = await enpsService.getSurveyStats("s1");

    expect(s.promoterPercent).toBe(33);
    expect(s.passivePercent).toBe(67);
    expect(s.score).toBe(33);
  });

  it("relança erro do banco", async () => {
    db.definirRpc("enps_respostas", { data: null, error: { message: "x" } });

    await expect(enpsService.getSurveyStats("s1")).rejects.toEqual({ message: "x" });
  });
});

describe("enpsService.getEngagementSnapshots", () => {
  it("sem departamento busca o consolidado da empresa (department_id nulo)", async () => {
    db.definir("engagement_snapshots", { data: [], error: null });

    await enpsService.getEngagementSnapshots();

    expect(chamadas("engagement_snapshots", "is")).toEqual([["department_id", null]]);
    expect(chamadas("engagement_snapshots", "eq")).toHaveLength(0);
  });

  it("com departamento filtra por ele em vez de nulo", async () => {
    db.definir("engagement_snapshots", { data: [], error: null });

    await enpsService.getEngagementSnapshots("d1");

    expect(chamadas("engagement_snapshots", "eq")).toEqual([["department_id", "d1"]]);
    expect(chamadas("engagement_snapshots", "is")).toHaveLength(0);
  });

  it("limite padrão é 12", async () => {
    db.definir("engagement_snapshots", { data: [], error: null });

    await enpsService.getEngagementSnapshots();

    expect(chamadas("engagement_snapshots", "limit")).toEqual([[12]]);
  });

  it("respeita o limite informado", async () => {
    db.definir("engagement_snapshots", { data: [], error: null });

    await enpsService.getEngagementSnapshots("d1", 3);

    expect(chamadas("engagement_snapshots", "limit")).toEqual([[3]]);
    expect(chamadas("engagement_snapshots", "order")).toEqual([["snapshot_date", { ascending: false }]]);
  });

  it("lista nula vira lista vazia", async () => {
    db.definir("engagement_snapshots", { data: null, error: null });

    await expect(enpsService.getEngagementSnapshots()).resolves.toEqual([]);
  });

  it("relança erro do banco", async () => {
    db.definir("engagement_snapshots", { data: null, error: { message: "x" } });

    await expect(enpsService.getEngagementSnapshots()).rejects.toEqual({ message: "x" });
  });
});

describe("enpsService.generateSnapshot", () => {
  it("chama a RPC com o período padrão semanal", async () => {
    db.definirRpc("generate_engagement_snapshot", { data: { id: "e1" }, error: null });

    await expect(enpsService.generateSnapshot()).resolves.toEqual({ id: "e1" });
    const rpc = db.state.calls.find((c: any) => c.op === "rpc");
    expect(rpc.args).toEqual(["generate_engagement_snapshot", { p_department_id: undefined, p_period_type: "weekly" }]);
  });

  it("repassa departamento e período informados", async () => {
    db.definirRpc("generate_engagement_snapshot", { data: null, error: null });

    await enpsService.generateSnapshot("d1", "monthly");

    const rpc = db.state.calls.find((c: any) => c.op === "rpc");
    expect(rpc.args[1]).toEqual({ p_department_id: "d1", p_period_type: "monthly" });
  });

  it("relança erro da RPC", async () => {
    db.definirRpc("generate_engagement_snapshot", { data: null, error: { message: "x" } });

    await expect(enpsService.generateSnapshot()).rejects.toEqual({ message: "x" });
  });
});

describe("enpsService.getActiveSurveyForUser", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  });

  it("filtra por vigência usando o instante atual", async () => {
    db.definir("enps_surveys", { data: [], error: null });

    await enpsService.getActiveSurveyForUser("u1");

    const agora = "2026-06-15T12:00:00.000Z";
    expect(chamadas("enps_surveys", "eq")).toContainEqual(["status", "active"]);
    expect(chamadas("enps_surveys", "lte")).toEqual([["starts_at", agora]]);
    expect(chamadas("enps_surveys", "gte")).toEqual([["ends_at", agora]]);
  });

  it("devolve a primeira pesquisa que o usuário ainda não respondeu", async () => {
    db.state.porTabela.set("enps_surveys", {
      data: [{ id: "s1" }, { id: "s2" }],
      error: null,
    });
    db.state.porTabela.set("enps_responses", {
      data: [{ survey_id: "s1" }],
      error: null,
    });

    const r = await enpsService.getActiveSurveyForUser("u1");

    expect(r).toEqual({ id: "s2" });
    // Uma resposta já dada não pode voltar para a tela: o filtro sai da URL.
    expect(chamadas("enps_responses", "in")).toEqual([["survey_id", ["s1", "s2"]]]);
    vi.useRealTimers();
  });

  it("consulta as respostas em uma única ida ao banco", async () => {
    db.definir("enps_surveys", { data: [{ id: "s1" }, { id: "s2" }, { id: "s3" }], error: null });
    db.definir("enps_responses", { data: [], error: null });

    await enpsService.getActiveSurveyForUser("u1");

    expect(chamadas("enps_responses", "select")).toHaveLength(1);
    expect(chamadas("enps_responses", "eq")).toEqual([["user_id", "u1"]]);
    expect(chamadas("enps_responses", "in")).toEqual([["survey_id", ["s1", "s2", "s3"]]]);
    vi.useRealTimers();
  });

  it("devolve nulo quando o usuário já respondeu tudo", async () => {
    db.definir("enps_surveys", { data: [{ id: "s1" }], error: null });
    db.definir("enps_responses", { data: [{ survey_id: "s1" }], error: null });

    await expect(enpsService.getActiveSurveyForUser("u1")).resolves.toBeNull();
    vi.useRealTimers();
  });

  it("devolve nulo quando não há pesquisa ativa", async () => {
    db.definir("enps_surveys", { data: [], error: null });

    await expect(enpsService.getActiveSurveyForUser("u1")).resolves.toBeNull();
    vi.useRealTimers();
  });

  it("relança erro do banco", async () => {
    db.definir("enps_surveys", { data: null, error: { message: "x" } });

    await expect(enpsService.getActiveSurveyForUser("u1")).rejects.toEqual({ message: "x" });
    vi.useRealTimers();
  });
});
