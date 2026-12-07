import { describe, expect, it, vi } from "vitest";
import {
  computeGini,
  mean,
  median,
  recommendBalancing,
  xpBalancingService,
} from "@/services/xpBalancingService";

const logs: any[] = [];
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: (...a: any[]) => logs.push(a), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

const amostra = (xp: number, daysActive = 10, userId = "u", level = 1) => ({ userId, xp, level, daysActive });

describe("median", () => {
  it("lista vazia vale 0", () => {
    expect(median([])).toBe(0);
  });

  it("ímpar pega o elemento central", () => {
    expect(median([5, 1, 9])).toBe(5);
  });

  it("par faz a média dos dois centrais", () => {
    expect(median([1, 3, 5, 7])).toBe(4);
  });

  it("não altera a lista original", () => {
    const entrada = [3, 1, 2];
    median(entrada);
    expect(entrada).toEqual([3, 1, 2]);
  });
});

describe("mean", () => {
  it("lista vazia vale 0", () => {
    expect(mean([])).toBe(0);
  });

  it("soma dividida pela quantidade", () => {
    expect(mean([2, 4, 6])).toBe(4);
  });
});

describe("computeGini", () => {
  it("lista vazia vale 0", () => {
    expect(computeGini([])).toBe(0);
  });

  it("todos iguais dão igualdade perfeita", () => {
    expect(computeGini([100, 100, 100, 100])).toBe(0);
  });

  it("todos zerados dão 0 (evita divisão por zero)", () => {
    expect(computeGini([0, 0, 0])).toBe(0);
  });

  it("concentração total aproxima de 1", () => {
    const g = computeGini([0, 0, 0, 0, 0, 0, 0, 0, 0, 1000]);
    expect(g).toBeGreaterThan(0.8);
    expect(g).toBeLessThanOrEqual(1);
  });

  it("é simétrico à ordem dos valores", () => {
    expect(computeGini([1, 5, 20, 100])).toBeCloseTo(computeGini([100, 20, 5, 1]), 10);
  });

  it("ignora valores negativos", () => {
    expect(computeGini([100, 100, -50])).toBe(0);
  });

  it("só negativos valem 0", () => {
    expect(computeGini([-1, -2])).toBe(0);
  });

  it("distribuição desigual conhecida", () => {
    // [0,0,0,0] + [1] → gini alto
    expect(computeGini([0, 0, 0, 0, 1])).toBeGreaterThan(0.6);
  });
});

describe("recommendBalancing", () => {
  it("sem amostras devolve recomendação neutra com aviso", () => {
    const r = recommendBalancing([]);

    expect(r.health).toBe("stagnant");
    expect(r.gini).toBe(0);
    expect(r.questMultiplierSuggestion).toBe(1);
    expect(r.rationale).toEqual(["Sem amostras suficientes para análise."]);
  });

  it("economia inflada pede corte de recompensas e loja mais cara", () => {
    // 1000 XP por dia em todos
    const r = recommendBalancing(Array.from({ length: 5 }, (_, i) => amostra(10000, 10, `u${i}`)));

    expect(r.health).toBe("inflated");
    expect(r.questMultiplierSuggestion).toBe(0.75);
    expect(r.penaltyMultiplierSuggestion).toBe(1.25);
    expect(r.shopPriceAdjustment).toBe(20);
    expect(r.rationale.length).toBe(3);
  });

  it("economia estagnada pede aumento de recompensas e loja mais barata", () => {
    // 10 XP/dia
    const r = recommendBalancing(Array.from({ length: 5 }, (_, i) => amostra(100, 10, `u${i}`)));

    expect(r.health).toBe("stagnant");
    expect(r.questMultiplierSuggestion).toBe(1.25);
    expect(r.penaltyMultiplierSuggestion).toBe(0.9);
    expect(r.shopPriceAdjustment).toBe(-15);
  });

  it("concentração extrema é classificada como desbalanceada", () => {
    const r = recommendBalancing([
      ...Array.from({ length: 9 }, (_, i) => amostra(10, 10, `b${i}`)),
      amostra(900000, 10, "top"),
    ]);

    expect(r.health).toBe("unbalanced");
    expect(r.rationale[0]).toContain("Gini alto");
    expect(r.questMultiplierSuggestion).toBe(1.1);
    expect(r.shopPriceAdjustment).toBe(10);
  });

  it("economia equilibrada mantém os parâmetros", () => {
    // ~100 XP/dia, distribuição parecida
    const r = recommendBalancing([
      amostra(900, 10, "a"), amostra(950, 10, "b"), amostra(1000, 10, "c"),
      amostra(1050, 10, "d"), amostra(1100, 10, "e"),
    ]);

    expect(r.health).toBe("healthy");
    expect(r.questMultiplierSuggestion).toBe(1);
    expect(r.shopPriceAdjustment).toBe(0);
    expect(r.rationale).toEqual(["Economia saudável — manter parâmetros atuais."]);
  });

  it("calcula mediana, média e XP por dia ativo", () => {
    const r = recommendBalancing([amostra(100, 10, "a"), amostra(400, 10, "b"), amostra(250, 5, "c")]);

    expect(r.medianXp).toBe(250);
    expect(r.meanXp).toBe(250);
    expect(r.xpPerActiveDay).toBe(30);
  });

  it("dias ativos zerados contam como 1 para não dividir por zero", () => {
    const r = recommendBalancing([amostra(50, 0, "a")]);

    expect(r.xpPerActiveDay).toBe(50);
  });

  it("XP negativo não derruba a análise", () => {
    const r = recommendBalancing([amostra(-500, 10, "a"), amostra(800, 10, "b")]);

    expect(r.gini).toBeGreaterThanOrEqual(0);
    expect(r.meanXp).toBeGreaterThanOrEqual(0);
  });

  it("distribuição enviesada ao topo recebe aviso de diminishing returns", () => {
    const r = recommendBalancing([
      amostra(100, 10, "a"), amostra(100, 10, "b"), amostra(100, 10, "c"),
      amostra(100, 10, "d"), amostra(2000, 10, "top"),
    ]);

    expect(r.rationale.some((x) => x.includes("diminishing returns"))).toBe(true);
  });

  it("gini é arredondado a 3 casas", () => {
    const r = recommendBalancing([amostra(1, 10, "a"), amostra(2, 10, "b"), amostra(7, 10, "c")]);

    expect(String(r.gini).split(".")[1].length).toBeLessThanOrEqual(3);
  });

  it("amostra inválida degrada para o estado de falha", () => {
    logs.length = 0;
    const r = recommendBalancing([{ userId: "a", xp: 10, get daysActive(): number { throw new Error("dado corrompido"); }, level: 1 }]);

    expect(r.health).toBe("stagnant");
    expect(r.rationale).toEqual(["Falha ao processar amostras de XP."]);
    expect(logs[0][0]).toBe("recommendBalancing");
  });

  it("o serviço expõe as quatro funções", () => {
    expect(xpBalancingService.recommendBalancing).toBe(recommendBalancing);
    expect(xpBalancingService.computeGini).toBe(computeGini);
    expect(xpBalancingService.median).toBe(median);
    expect(xpBalancingService.mean).toBe(mean);
  });
});
