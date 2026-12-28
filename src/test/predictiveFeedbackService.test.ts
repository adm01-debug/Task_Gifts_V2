import { describe, expect, it, vi } from "vitest";
import {
  predictEngagement,
  computeEngagementScore,
  classifyTrend,
  predictiveFeedbackService,
} from "@/services/predictiveFeedbackService";

const logs: any[] = [];
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: (...a: any[]) => logs.push(a), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

const sinal = (over: any = {}) => ({
  streak: 14, daysInactive: 0, recentXpGain: 500, punctualityRate: 1, questsCompleted7d: 10, ...over,
});

describe("computeEngagementScore", () => {
  it("sinal máximo vale 100", () => {
    expect(computeEngagementScore(sinal())).toBe(100);
  });

  it("sinal zerado vale 0", () => {
    expect(computeEngagementScore({ streak: 0, daysInactive: 7, recentXpGain: 0, punctualityRate: 0, questsCompleted7d: 0 })).toBe(0);
  });

  it("pondera cada sinal conforme os pesos documentados", () => {
    // só streak no teto → 0.25
    expect(computeEngagementScore(sinal({ recentXpGain: 0, punctualityRate: 0, questsCompleted7d: 0, daysInactive: 7 }))).toBe(25);
    // só inatividade nula (7 dias) → 0.30
    expect(computeEngagementScore(sinal({ streak: 0, recentXpGain: 0, punctualityRate: 0, questsCompleted7d: 0 }))).toBe(30);
    // só XP no teto → 0.20
    expect(computeEngagementScore(sinal({ streak: 0, daysInactive: 7, punctualityRate: 0, questsCompleted7d: 0 }))).toBe(20);
  });

  it("valores acima do teto não estouram 100", () => {
    expect(computeEngagementScore(sinal({ streak: 999, recentXpGain: 99999, questsCompleted7d: 999 }))).toBe(100);
  });

  it("valores negativos não derrubam abaixo de zero", () => {
    expect(computeEngagementScore({ streak: -5, daysInactive: 99, recentXpGain: -100, punctualityRate: -1, questsCompleted7d: -3 })).toBe(0);
  });

  it("cada sinal é proporcional à metade da meta", () => {
    // streak 7 de 14 = 0.5 → 12.5 → arredonda 13
    expect(computeEngagementScore({ streak: 7, daysInactive: 7, recentXpGain: 0, punctualityRate: 0, questsCompleted7d: 0 })).toBe(13);
    // 250 XP de 500 = 0.5 → 10
    expect(computeEngagementScore({ streak: 0, daysInactive: 7, recentXpGain: 250, punctualityRate: 0, questsCompleted7d: 0 })).toBe(10);
    // 5 quests de 10 = 0.5 → 5
    expect(computeEngagementScore({ streak: 0, daysInactive: 7, recentXpGain: 0, punctualityRate: 0, questsCompleted7d: 5 })).toBe(5);
  });
});

describe("classifyTrend", () => {
  it.each([
    [100, 0, "rising"],
    [70, 0, "rising"],
    [69, 0, "stable"],
    [45, 0, "stable"],
    [44, 0, "declining"],
    [25, 0, "declining"],
    [24, 0, "critical"],
  ])("nota %s com %s dias inativo → %s", (nota, dias, esperado) => {
    expect(classifyTrend(nota, dias)).toBe(esperado);
  });

  it("7 dias ou mais inativo é sempre crítico, mesmo com nota alta", () => {
    expect(classifyTrend(100, 7)).toBe("critical");
    expect(classifyTrend(100, 30)).toBe("critical");
  });

  it("6 dias inativo ainda usa a nota", () => {
    expect(classifyTrend(100, 6)).toBe("rising");
  });
});

describe("predictEngagement", () => {
  it("devolve nota, tendência, manchete e sugestões", () => {
    const r = predictEngagement(sinal({ questsCompleted7d: 1, punctualityRate: 0.4, recentXpGain: 50, daysInactive: 4 }));

    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.headline).toMatch(/Engajamento/);
    expect(r.suggestions.length).toBeGreaterThan(0);
    expect(r.suggestions.length).toBeLessThanOrEqual(3);
  });

  it("sinal perfeito é tendência em alta", () => {
    const r = predictEngagement(sinal());

    expect(r.trend).toBe("rising");
    expect(r.headline).toBe("Engajamento em alta — continue nesse ritmo.");
  });

  it("sugere check-in quando o usuário está parado há 3 dias ou mais", () => {
    const r = predictEngagement(sinal({ daysInactive: 3 }));

    expect(r.suggestions).toContain("Faça o check-in de hoje para reativar seu streak.");
  });

  it("sugere pontualidade abaixo de 70%", () => {
    const r = predictEngagement(sinal({ punctualityRate: 0.5 }));

    expect(r.suggestions).toContain("Melhore sua pontualidade — impacta direto no ranking.");
  });

  it("sugere quests quando há menos de 3 na semana", () => {
    const r = predictEngagement(sinal({ questsCompleted7d: 2 }));

    expect(r.suggestions).toContain("Complete ao menos 3 missões esta semana para ganhar bônus.");
  });

  it("sugere trilhas curtas com menos de 100 XP", () => {
    const r = predictEngagement(sinal({ recentXpGain: 50 }));

    expect(r.suggestions).toContain("Explore trilhas curtas de aprendizagem para XP rápido.");
  });

  it("nunca passa de 3 sugestões (as de maior impacto primeiro)", () => {
    const r = predictEngagement({ streak: 0, daysInactive: 10, recentXpGain: 0, punctualityRate: 0, questsCompleted7d: 0 });

    expect(r.suggestions).toEqual([
      "Faça o check-in de hoje para reativar seu streak.",
      "Melhore sua pontualidade — impacta direto no ranking.",
      "Complete ao menos 3 missões esta semana para ganhar bônus.",
    ]);
  });

  it("usuário em alta sem pendências recebe incentivo", () => {
    const r = predictEngagement(sinal());

    expect(r.suggestions).toEqual(["Excelente ritmo — mantenha para subir de liga!"]);
  });

  it("usuário em alta com pendência não recebe o incentivo genérico", () => {
    const r = predictEngagement(sinal({ punctualityRate: 0.5 }));

    expect(r.suggestions).not.toContain("Excelente ritmo — mantenha para subir de liga!");
  });

  it("confiança mínima é 0.4 mesmo sem sinal nenhum", () => {
    const r = predictEngagement({ streak: 0, daysInactive: 0, recentXpGain: 0, punctualityRate: 0, questsCompleted7d: 0 });

    expect(r.confidence).toBeCloseTo(0.4);
  });

  it("confiança chega a 1 com todos os sinais presentes", () => {
    expect(predictEngagement(sinal()).confidence).toBe(1);
  });

  it("confiança cresce 0.15 por sinal disponível", () => {
    expect(predictEngagement({ streak: 1, daysInactive: 0, recentXpGain: 0, punctualityRate: 0, questsCompleted7d: 0 }).confidence).toBeCloseTo(0.55);
    expect(predictEngagement({ streak: 1, daysInactive: 0, recentXpGain: 1, punctualityRate: 0, questsCompleted7d: 0 }).confidence).toBeCloseTo(0.7);
  });

  it("entrada inválida degrada para o estado crítico em vez de explodir", () => {
    logs.length = 0;
    const r = predictEngagement(null as any);

    expect(r.trend).toBe("critical");
    expect(r.score).toBe(0);
    expect(r.suggestions).toEqual([]);
    expect(r.confidence).toBe(0);
    expect(r.headline).toBe("Não foi possível calcular o feedback preditivo.");
    expect(logs[0][0]).toBe("predictEngagement");
  });

  it("o serviço expõe as três funções públicas", () => {
    expect(predictiveFeedbackService.predictEngagement).toBe(predictEngagement);
    expect(predictiveFeedbackService.computeEngagementScore).toBe(computeEngagementScore);
    expect(predictiveFeedbackService.classifyTrend).toBe(classifyTrend);
  });
});
