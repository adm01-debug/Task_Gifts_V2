import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  RISK_LEVEL_CLASS,
  RISK_LEVEL_DEADLINE_DAYS,
  RISK_LEVEL_LABEL,
  RISK_THRESHOLDS,
  generateActionPlanFromNr1Category,
  nr1PlanDeadlineDays,
  nr1PlanTargetScore,
  nr1RiskService,
  requiresActionPlan,
  riskGrade,
  riskLevel,
} from "@/services/nr1RiskService";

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

describe("riskGrade", () => {
  it("aplica a matriz probabilidade x severidade", () => {
    // (10 - 2) * 3 = 24
    expect(riskGrade(2, 3)).toBe(24);
    // (10 - 8) * 1 = 2
    expect(riskGrade(8, 1)).toBe(2);
  });

  it("clima perfeito zera o grau", () => {
    expect(riskGrade(10, 3)).toBe(0);
  });

  it("prende o score no intervalo 0 a 10", () => {
    expect(riskGrade(-5, 2)).toBe(20);
    expect(riskGrade(99, 2)).toBe(0);
  });

  it("arredonda para duas casas", () => {
    expect(riskGrade(6.666, 3)).toBe(10);
    expect(riskGrade(7.7777, 3)).toBeCloseTo(6.67);
  });

  it("sem score ou peso inválido devolve null", () => {
    expect(riskGrade(null, 2)).toBeNull();
    expect(riskGrade(undefined, 2)).toBeNull();
    expect(riskGrade(5, 0)).toBeNull();
    expect(riskGrade(5, -1)).toBeNull();
    expect(riskGrade(Number.NaN, 2)).toBeNull();
  });
});

describe("riskLevel", () => {
  it.each([
    [RISK_THRESHOLDS.critical, "critical"],
    [30, "critical"],
    [RISK_THRESHOLDS.critical - 0.01, "high"],
    [RISK_THRESHOLDS.high, "high"],
    [RISK_THRESHOLDS.high - 0.01, "moderate"],
    [RISK_THRESHOLDS.moderate, "moderate"],
    [RISK_THRESHOLDS.moderate - 0.01, "low"],
    [0, "low"],
  ])("grau %s → %s", (grau, esperado) => {
    expect(riskLevel(grau)).toBe(esperado);
  });

  it("grau ausente é tratado como baixo", () => {
    expect(riskLevel(null)).toBe("low");
    expect(riskLevel(undefined)).toBe("low");
    expect(riskLevel(Number.NaN)).toBe("low");
  });
});

describe("tabelas de rótulo, prazo e exigência", () => {
  it("cada nível tem rótulo em português", () => {
    expect(RISK_LEVEL_LABEL).toEqual({ critical: "Crítico", high: "Alto", moderate: "Moderado", low: "Baixo" });
  });

  it("cada nível tem classe visual", () => {
    expect(RISK_LEVEL_CLASS.critical).toContain("destructive");
    expect(RISK_LEVEL_CLASS.low).toContain("success");
  });

  it("prazos legais por nível", () => {
    expect(RISK_LEVEL_DEADLINE_DAYS).toEqual({ critical: 30, high: 60, moderate: 90, low: null });
  });

  it("plano de ação é exigível apenas em crítico e alto", () => {
    expect(requiresActionPlan("critical")).toBe(true);
    expect(requiresActionPlan("high")).toBe(true);
    expect(requiresActionPlan("moderate")).toBe(false);
    expect(requiresActionPlan("low")).toBe(false);
  });

  it("prazo efetivo do plano nunca é nulo", () => {
    expect(nr1PlanDeadlineDays("critical")).toBe(30);
    expect(nr1PlanDeadlineDays("high")).toBe(60);
    expect(nr1PlanDeadlineDays("moderate")).toBe(90);
    expect(nr1PlanDeadlineDays("low")).toBe(90);
  });
});

describe("nr1PlanTargetScore", () => {
  it("soma 1.5 pontos ao score atual", () => {
    expect(nr1PlanTargetScore(5)).toBe(6.5);
    expect(nr1PlanTargetScore(2.25)).toBe(3.75);
  });

  it("nunca passa de 10", () => {
    expect(nr1PlanTargetScore(9)).toBe(10);
    expect(nr1PlanTargetScore(10)).toBe(10);
  });

  it("assume 5 quando o score está ausente", () => {
    expect(nr1PlanTargetScore(null)).toBe(6.5);
    expect(nr1PlanTargetScore(undefined)).toBe(6.5);
  });
});

describe("nr1RiskService", () => {
  it("aplica os filtros padrão (90 dias, todos os departamentos)", async () => {
    h.state.rpcResp = { data: [], error: null };

    await nr1RiskService.getRiskMatrix();

    expect(h.state.rpcCalls[0]).toEqual({ nome: "get_nr1_risk_matrix", args: { p_department_id: undefined, p_days: 90 } });
  });

  it("repassa os filtros pedidos", async () => {
    h.state.rpcResp = { data: [], error: null };

    await nr1RiskService.getRiskMatrix({ departmentId: "d1", days: 30 });

    expect(h.state.rpcCalls[0].args).toEqual({ p_department_id: "d1", p_days: 30 });
  });

  it("devolve as linhas da matriz", async () => {
    h.state.rpcResp = { data: [{ category_key: "sobrecarga", risk_level: "high" }], error: null };

    const r = await nr1RiskService.getRiskMatrix();

    expect(r).toHaveLength(1);
    expect(r[0].category_key).toBe("sobrecarga");
  });

  it("resposta não-array vira lista vazia", async () => {
    h.state.rpcResp = { data: { invalido: true }, error: null };

    await expect(nr1RiskService.getRiskMatrix()).resolves.toEqual([]);
  });

  it("erro na matriz propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: { message: "sem permissão" } };

    await expect(nr1RiskService.getRiskMatrix()).rejects.toEqual({ message: "sem permissão" });
    expect(String(h.state.logs[0][0])).toContain("matriz de riscos");
  });

  it("resumo pega a primeira linha", async () => {
    h.state.rpcResp = { data: [{ categories_evaluated: 6, critical_count: 1 }], error: null };

    const r = await nr1RiskService.getSummary({ days: 60 });

    expect(h.state.rpcCalls[0]).toEqual({ nome: "get_nr1_summary", args: { p_department_id: undefined, p_days: 60 } });
    expect(r).toMatchObject({ categories_evaluated: 6, critical_count: 1 });
  });

  it("resumo vazio devolve null", async () => {
    h.state.rpcResp = { data: [], error: null };

    await expect(nr1RiskService.getSummary()).resolves.toBeNull();
  });

  it("erro no resumo propaga", async () => {
    h.state.rpcResp = { data: null, error: { message: "x" } };

    await expect(nr1RiskService.getSummary()).rejects.toEqual({ message: "x" });
  });
});

describe("generateActionPlanFromNr1Category", () => {
  it("gera o plano pela RPC com os padrões", async () => {
    h.state.rpcResp = { data: "plano-123", error: null };

    const r = await generateActionPlanFromNr1Category({ categoryKey: "sobrecarga" });

    expect(h.state.rpcCalls[0]).toEqual({
      nome: "generate_action_plan_from_nr1_category",
      args: { p_category_key: "sobrecarga", p_department_id: undefined, p_days: 90 },
    });
    expect(r).toBe("plano-123");
  });

  it("repassa departamento e janela", async () => {
    h.state.rpcResp = { data: "plano", error: null };

    await generateActionPlanFromNr1Category({ categoryKey: "assedio", departmentId: "d1", days: 30 });

    expect(h.state.rpcCalls[0].args).toEqual({ p_category_key: "assedio", p_department_id: "d1", p_days: 30 });
  });

  it("recusa categoria vazia sem chamar o banco", async () => {
    await expect(generateActionPlanFromNr1Category({ categoryKey: "   " })).rejects.toThrow("Categoria de risco inválida.");
    expect(h.state.rpcCalls).toHaveLength(0);
  });

  it("falha do banco propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: { message: "rls" } };

    await expect(generateActionPlanFromNr1Category({ categoryKey: "sobrecarga" })).rejects.toEqual({ message: "rls" });
    expect(String(h.state.logs[0][0])).toContain("plano de tratativa");
  });

  it("resposta vazia vira erro claro", async () => {
    h.state.rpcResp = { data: "", error: null };

    await expect(generateActionPlanFromNr1Category({ categoryKey: "sobrecarga" })).rejects.toThrow("O plano de tratativa não pôde ser criado.");
  });

  it("resposta não textual vira erro claro", async () => {
    h.state.rpcResp = { data: 42, error: null };

    await expect(generateActionPlanFromNr1Category({ categoryKey: "sobrecarga" })).rejects.toThrow("O plano de tratativa não pôde ser criado.");
  });
});
