import { describe, expect, it } from "vitest";
import { successionService } from "@/services/successionService";

const hipo = (over: any = {}) => ({
  overallScore: 70,
  factors: { performance: 70, learning: 70, engagement: 70, collaboration: 70, growth: 70 },
  readyFor: [] as string[],
  ...over,
});

describe("successionService.calculateMatchScore", () => {
  it("combina 50% do HiPo com 15% de performance e 15% de crescimento", () => {
    // 70*0.5 + 70/100*15 + 70/100*15 = 35 + 10.5 + 10.5 = 56
    expect(successionService.calculateMatchScore(hipo())).toBe(56);
  });

  it("acrescenta 20 pontos quando pronto para liderança", () => {
    expect(successionService.calculateMatchScore(hipo({ readyFor: ["Liderança"] }))).toBe(76);
  });

  it("acrescenta 20 pontos quando pronto para promoção", () => {
    expect(successionService.calculateMatchScore(hipo({ readyFor: ["promoção"] }))).toBe(76);
  });

  it("o bônus de prontidão não se acumula", () => {
    expect(successionService.calculateMatchScore(hipo({ readyFor: ["Liderança", "promoção"] }))).toBe(76);
  });

  it("outros motivos não dão bônus", () => {
    expect(successionService.calculateMatchScore(hipo({ readyFor: ["Mentoria"] }))).toBe(56);
  });

  it("nunca passa de 100", () => {
    const r = successionService.calculateMatchScore(hipo({ overallScore: 100, readyFor: ["Liderança"], factors: { performance: 100, learning: 100, engagement: 100, collaboration: 100, growth: 100 } }));
    expect(r).toBe(100);
  });

  it("arredonda o resultado", () => {
    // 71*0.5 + 0.55*15 + 0.35*15 = 35.5 + 8.25 + 5.25 = 49
    expect(successionService.calculateMatchScore(hipo({ overallScore: 71, factors: { performance: 55, learning: 0, engagement: 0, collaboration: 0, growth: 35 } }))).toBe(49);
  });
});

describe("successionService.determineReadiness", () => {
  const prontidao = (overall: number, match: number) => successionService.determineReadiness(hipo({ overallScore: overall }), match);

  it("85 ou mais está pronto agora", () => {
    expect(prontidao(100, 63).readiness).toBe("ready_now");
  });

  it("limite exato de 85 conta como pronto agora", () => {
    // 90*0.6 + 77*0.4 = 54 + 30.8 = 84.8 → 85
    expect(prontidao(90, 77)).toEqual({ readiness: "ready_now", readinessScore: 85 });
  });

  it("entre 70 e 84 fica pronto em 1 ano", () => {
    expect(prontidao(70, 70)).toEqual({ readiness: "ready_1_year", readinessScore: 70 });
  });

  it("entre 55 e 69 fica pronto em 2 anos", () => {
    expect(prontidao(55, 55)).toEqual({ readiness: "ready_2_years", readinessScore: 55 });
  });

  it("abaixo de 55 está em desenvolvimento", () => {
    expect(prontidao(40, 30)).toEqual({ readiness: "developing", readinessScore: 36 });
  });

  it("pondera 60% HiPo e 40% aderência", () => {
    expect(prontidao(80, 50).readinessScore).toBe(68);
  });
});

describe("successionService.identifyGaps", () => {
  it("sem nenhum fator abaixo de 60 só falta liderança", () => {
    expect(successionService.identifyGaps(hipo())).toEqual(["Desenvolver liderança"]);
  });

  it("lista cada fator abaixo de 60", () => {
    const gaps = successionService.identifyGaps(hipo({
      factors: { performance: 59, learning: 10, engagement: 10, collaboration: 10, growth: 10 },
    }));

    expect(gaps).toEqual([
      "Melhorar performance geral", "Investir em capacitação", "Aumentar engajamento", "Desenvolver habilidades colaborativas",
    ]);
  });

  it("60 exato não é gap", () => {
    const gaps = successionService.identifyGaps(hipo({
      factors: { performance: 60, learning: 60, engagement: 60, collaboration: 60, growth: 60 },
    }));

    expect(gaps).toEqual(["Desenvolver liderança"]);
  });

  it("nunca devolve mais de 4 lacunas", () => {
    expect(successionService.identifyGaps(hipo({
      factors: { performance: 0, learning: 0, engagement: 0, collaboration: 0, growth: 0 },
    })).length).toBe(4);
  });

  it("quem já está pronto para liderança não tem essa lacuna", () => {
    expect(successionService.identifyGaps(hipo({ readyFor: ["Liderança"] }))).toEqual([]);
  });
});

describe("successionService.suggestDevelopmentActions", () => {
  it("pronto agora: preparar transição", () => {
    const a = successionService.suggestDevelopmentActions([], "ready_now");
    expect(a[0]).toBe("Preparar transição gradual");
    expect(a).toHaveLength(2);
  });

  it("1 ano: mentoria intensiva", () => {
    expect(successionService.suggestDevelopmentActions([], "ready_1_year")[0]).toBe("Programa de mentoria intensiva");
  });

  it("2 anos: PDI de liderança", () => {
    expect(successionService.suggestDevelopmentActions([], "ready_2_years")[0]).toBe("PDI focado em liderança");
  });

  it("em desenvolvimento: competências técnicas", () => {
    expect(successionService.suggestDevelopmentActions([], "developing")[0]).toBe("Desenvolver competências técnicas");
  });

  it("lacuna de liderança acrescenta curso executivo", () => {
    expect(successionService.suggestDevelopmentActions(["Desenvolver liderança"], "ready_2_years")).toContain("Curso de liderança executiva");
  });

  it("lacuna de performance acrescenta coaching", () => {
    expect(successionService.suggestDevelopmentActions(["Melhorar performance geral"], "developing")).toContain("Coaching de performance");
  });

  it("nunca devolve mais de 4 ações", () => {
    const a = successionService.suggestDevelopmentActions(["Desenvolver liderança", "Melhorar performance geral"], "developing");
    expect(a).toHaveLength(4);
  });
});
