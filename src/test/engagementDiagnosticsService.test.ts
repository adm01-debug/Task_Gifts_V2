import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MIN_RESPONDENTS, ZONE_CLASS, ZONE_LABEL, engagementDiagnosticsService,
  getPillarBenchmark, scoreZone,
} from "@/services/engagementDiagnosticsService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), rpc: [] as any[], logs: [] as any[] };
  return {
    state,
    rpcFn: (nome: string, args: any) => {
      state.rpc.push({ nome, args });
      const f = state.filas.get(nome);
      return Promise.resolve(f && f.length > 0 ? f.shift() : { data: [], error: null });
    },
    log: (...a: any[]) => state.logs.push(a),
    ler: (nome: string, ...rs: any[]) => state.filas.set(nome, rs),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: h.rpcFn } }));
vi.mock("@/services/loggingService", () => ({
  logger: { error: (...a: any[]) => h.log(...a), warn: vi.fn(), info: vi.fn() },
}));

beforeEach(() => {
  h.state.filas.clear();
  h.state.rpc.length = 0;
  h.state.logs.length = 0;
});

describe("scoreZone", () => {
  it("abaixo de 4 é crítico", () => {
    expect(scoreZone(0)).toBe("critical");
    expect(scoreZone(3.99)).toBe("critical");
  });

  it("de 4 até abaixo de 6 é atenção", () => {
    expect(scoreZone(4)).toBe("attention");
    expect(scoreZone(5.99)).toBe("attention");
  });

  it("de 6 até abaixo de 7,5 é neutro", () => {
    expect(scoreZone(6)).toBe("neutral");
    expect(scoreZone(7.49)).toBe("neutral");
  });

  it("de 7,5 até abaixo de 9 é bom", () => {
    expect(scoreZone(7.5)).toBe("good");
    expect(scoreZone(8.99)).toBe("good");
  });

  it("9 ou mais é excelente", () => {
    expect(scoreZone(9)).toBe("excellent");
    expect(scoreZone(10)).toBe("excellent");
  });

  it("valor ausente ou inválido cai em neutro", () => {
    expect(scoreZone(null)).toBe("neutral");
    expect(scoreZone(undefined)).toBe("neutral");
    expect(scoreZone(NaN)).toBe("neutral");
    expect(scoreZone(Infinity)).toBe("neutral");
  });

  it("zero é crítico, não neutro", () => {
    expect(scoreZone(0)).not.toBe("neutral");
  });

  it("toda zona tem rótulo em português e classe de token", () => {
    (["critical", "attention", "neutral", "good", "excellent"] as const).forEach((z) => {
      expect(ZONE_LABEL[z].length).toBeGreaterThan(0);
      expect(ZONE_CLASS[z].length).toBeGreaterThan(0);
    });
  });

  it("as classes usam tokens semânticos, nunca cor fixa", () => {
    Object.values(ZONE_CLASS).forEach((c) => expect(c).not.toMatch(/#[0-9a-f]{3,6}/i));
  });
});

describe("mínimo de respondentes", () => {
  it("é 5, igual à regra do banco", () => {
    expect(MIN_RESPONDENTS).toBe(5);
  });
});

describe("engagementDiagnosticsService — consultas", () => {
  it("visão geral usa 90 dias por padrão", async () => {
    h.ler("get_engagement_overview", { data: [{ overall_score: 7.2 }], error: null });

    const r = await engagementDiagnosticsService.getOverview();

    expect(h.state.rpc[0].args).toEqual({ p_department_id: undefined, p_days: 90 });
    expect(r).toMatchObject({ overall_score: 7.2 });
  });

  it("filtros de departamento e período são repassados", async () => {
    h.ler("get_engagement_overview", { data: [], error: null });

    await engagementDiagnosticsService.getOverview({ departmentId: "d1", days: 30 });

    expect(h.state.rpc[0].args).toEqual({ p_department_id: "d1", p_days: 30 });
  });

  it("sem linha devolve null", async () => {
    h.ler("get_engagement_overview", { data: [], error: null });

    await expect(engagementDiagnosticsService.getOverview()).resolves.toBeNull();
  });

  it("retorno não-array é tratado como vazio", async () => {
    h.ler("get_engagement_overview", { data: { overall_score: 5 }, error: null });

    await expect(engagementDiagnosticsService.getOverview()).resolves.toBeNull();
  });

  it("erro propaga e é registrado", async () => {
    h.ler("get_engagement_overview", { error: { message: "rls" } });

    await expect(engagementDiagnosticsService.getOverview()).rejects.toEqual({ message: "rls" });
    expect(h.state.logs[0][0]).toBe("Falha ao obter visão geral de engajamento");
  });

  it("pilares, fatores, eNPS e correlações usam as RPCs certas", async () => {
    h.ler("get_engagement_pillar_scores", { data: [{ pillar: "clima" }], error: null });
    h.ler("get_engagement_factor_scores", { data: [{ factor_id: "f1" }], error: null });
    h.ler("get_engagement_nps", { data: [{ metric: "enps" }], error: null });
    h.ler("get_engagement_pillar_correlations", { data: [{ pillar_a: "clima" }], error: null });

    const pilares = await engagementDiagnosticsService.getPillarScores({ days: 60 });
    const fatores = await engagementDiagnosticsService.getFactorScores();
    const nps = await engagementDiagnosticsService.getNps();
    const corr = await engagementDiagnosticsService.getCorrelations(30);

    expect(pilares).toHaveLength(1);
    expect(fatores).toHaveLength(1);
    expect(nps).toHaveLength(1);
    expect(corr).toHaveLength(1);
    expect(h.state.rpc.map((c: any) => c.nome)).toEqual([
      "get_engagement_pillar_scores", "get_engagement_factor_scores",
      "get_engagement_nps", "get_engagement_pillar_correlations",
    ]);
    expect(h.state.rpc[0].args.p_days).toBe(60);
    expect(h.state.rpc[3].args).toEqual({ p_days: 30 });
  });

  it("erro nas correlações propaga", async () => {
    h.ler("get_engagement_pillar_correlations", { error: { message: "x" } });

    await expect(engagementDiagnosticsService.getCorrelations()).rejects.toEqual({ message: "x" });
    expect(h.state.rpc[0].args).toEqual({ p_days: 180 });
  });
});

describe("histórico de eNPS", () => {
  it("12 meses no grão mensal por padrão", async () => {
    h.ler("get_engagement_nps_history", { data: [{ month: "2026-01" }], error: null });

    const r = await engagementDiagnosticsService.getNpsHistory();

    expect(h.state.rpc[0].args).toEqual({ p_department_id: undefined, p_months: 12, p_bucket: "month" });
    expect(r).toHaveLength(1);
  });

  it("meses abaixo de 1 sobem para 1", async () => {
    h.ler("get_engagement_nps_history", { data: [], error: null });

    await engagementDiagnosticsService.getNpsHistory({ months: 0 });

    expect(h.state.rpc[0].args.p_months).toBe(1);
  });

  it("meses acima de 36 descem para 36", async () => {
    h.ler("get_engagement_nps_history", { data: [], error: null });

    await engagementDiagnosticsService.getNpsHistory({ months: 100 });

    expect(h.state.rpc[0].args.p_months).toBe(36);
  });

  it("permite agrupar por semana", async () => {
    h.ler("get_engagement_nps_history", { data: [], error: null });

    await engagementDiagnosticsService.getNpsHistory({ bucket: "week", months: 6, departmentId: "d1" });

    expect(h.state.rpc[0].args).toEqual({ p_department_id: "d1", p_months: 6, p_bucket: "week" });
  });

  it("erro no histórico propaga", async () => {
    h.ler("get_engagement_nps_history", { error: { message: "x" } });

    await expect(engagementDiagnosticsService.getNpsHistory()).rejects.toEqual({ message: "x" });
  });
});

describe("getPillarBenchmark", () => {
  it("repassa segmento de mercado normalizado", async () => {
    h.ler("get_engagement_pillar_benchmark", { data: [{ pillar: "clima" }], error: null });

    const r = await getPillarBenchmark({ departmentId: "d1", days: 45 }, { industry: "Tecnologia", companySize: "media" });

    expect(h.state.rpc[0].nome).toBe("get_engagement_pillar_benchmark");
    expect(h.state.rpc[0].args).toMatchObject({ p_department_id: "d1", p_days: 45 });
    expect(h.state.rpc[0].args).toHaveProperty("p_industry");
    expect(h.state.rpc[0].args).toHaveProperty("p_company_size");
    expect(r).toHaveLength(1);
  });

  it("sem segmento informado ainda consulta", async () => {
    h.ler("get_engagement_pillar_benchmark", { data: [], error: null });

    await getPillarBenchmark();

    expect(h.state.rpc[0].args.p_days).toBe(90);
  });

  it("erro propaga", async () => {
    h.ler("get_engagement_pillar_benchmark", { error: { message: "x" } });

    await expect(getPillarBenchmark()).rejects.toEqual({ message: "x" });
  });
});
