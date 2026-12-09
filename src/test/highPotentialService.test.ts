import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const state: any = { respostas: new Map<string, any[]>(), erro: null as any };
  const builder = (table: string) => {
    const b: any = {
      select: () => b, eq: () => b, in: () => b, gte: () => b, lte: () => b, order: () => b, limit: () => b,
      not: () => b, is: () => b, or: () => b,
      maybeSingle: async () => state.erro ? { data: null, error: state.erro } : (state.respostas.get(table)?.shift() ?? { data: null, error: null }),
      single: async () => state.erro ? { data: null, error: state.erro } : (state.respostas.get(table)?.shift() ?? { data: null, error: null }),
      then: (r: any) => {
        if (state.erro) return Promise.resolve({ data: null, error: state.erro }).then(r);
        return Promise.resolve(state.respostas.get(table)?.shift() ?? { data: [], error: null }).then(r);
      },
    };
    return b;
  };
  return {
    state,
    set: (t: string, ...rs: any[]) => state.respostas.set(t, rs.map((d) => ({ data: d, error: null }))),
    fail: (e: any) => { state.erro = e; },
    reset: () => { state.respostas.clear(); state.erro = null; },
    from: vi.fn((t: string) => builder(t)),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock("@/services/profilesService", () => ({ PROFILE_SAFE_COLUMNS: "id, display_name" }));

const { highPotentialService } = await import("@/services/highPotentialService");

const fatores = (over: Partial<Record<string, number>> = {}) => ({
  performance: 0, learning: 0, engagement: 0, consistency: 0, collaboration: 0, growth: 0, ...over,
});
const completo = (v: number) => ({ performance: v, learning: v, engagement: v, consistency: v, collaboration: v, growth: v });

describe("highPotentialService", () => {
  describe("nota geral", () => {
    it("tudo zero dá nota zero", () => {
      expect(highPotentialService.calculateOverallScore(completo(0))).toBe(0);
    });

    it("tudo 100 dá nota 100 (os pesos somam 1)", () => {
      expect(highPotentialService.calculateOverallScore(completo(100))).toBe(100);
    });

    it("performance pesa mais que colaboração", () => {
      const so_performance = highPotentialService.calculateOverallScore(fatores({ performance: 100 }));
      const so_colaboracao = highPotentialService.calculateOverallScore(fatores({ collaboration: 100 }));
      expect(so_performance).toBe(25);
      expect(so_colaboracao).toBe(10);
      expect(so_performance).toBeGreaterThan(so_colaboracao);
    });

    it("arredonda a nota em vez de truncar", () => {
      // 0.25*70 + 0.20*70 + 0.15*70 + 0.15*70 + 0.10*70 + 0.15*70 = 70
      expect(highPotentialService.calculateOverallScore(completo(70))).toBe(70);
      expect(highPotentialService.calculateOverallScore(fatores({ performance: 10 }))).toBe(3); // 2.5 → 3
    });
  });

  describe("pontos fortes", () => {
    it("lista no máximo 3 forças, das maiores para as menores", () => {
      const forcas = highPotentialService.determineStrengths(
        fatores({ performance: 90, learning: 80, engagement: 70, consistency: 65, collaboration: 10, growth: 10 }),
      );
      expect(forcas).toEqual(["Alta Performance", "Aprendizado Contínuo", "Alto Engajamento"]);
    });

    it("ignora fator abaixo de 60", () => {
      const forcas = highPotentialService.determineStrengths(fatores({ performance: 59, learning: 60 }));
      expect(forcas).toEqual(["Aprendizado Contínuo"]);
    });

    it("tudo baixo não gera força nenhuma", () => {
      expect(highPotentialService.determineStrengths(completo(10))).toEqual([]);
    });
  });

  describe("prontidão", () => {
    it("nota 80 libera promoção imediata", () => {
      const pronto = highPotentialService.determineReadyFor(80, completo(50));
      expect(pronto).toContain("Promoção imediata");
    });

    it("nota 70 libera liderança, mas não promoção imediata", () => {
      const pronto = highPotentialService.determineReadyFor(70, completo(10));
      expect(pronto).toContain("Liderança de equipe");
      expect(pronto).not.toContain("Promoção imediata");
    });

    it("aprendizado alto libera mentoria", () => {
      expect(highPotentialService.determineReadyFor(30, fatores({ learning: 70 }))).toContain(
        "Mentoria de novos colaboradores",
      );
    });

    it("nota entre 60 e 69 sem outro critério cai em desenvolvimento acelerado", () => {
      const pronto = highPotentialService.determineReadyFor(60, completo(10));
      expect(pronto).toContain("Desenvolvimento acelerado");
      expect(pronto).toContain("Job rotation");
    });

    it("nunca devolve mais de 3 recomendações", () => {
      const pronto = highPotentialService.determineReadyFor(95, completo(90));
      expect(pronto.length).toBeLessThanOrEqual(3);
    });

    it("nota baixa não libera nada", () => {
      expect(highPotentialService.determineReadyFor(30, completo(10))).toEqual([]);
    });
  });

  describe("risco de saída", () => {
    it("bom desempenho com engajamento baixo é risco alto", () => {
      expect(highPotentialService.determineRiskOfLeaving(fatores({ performance: 80, engagement: 30 }))).toBe("high");
    });

    it("engajamento abaixo de 40 é risco alto mesmo sem desempenho alto", () => {
      expect(highPotentialService.determineRiskOfLeaving(fatores({ performance: 10, engagement: 39 }))).toBe("high");
    });

    it("engajamento entre 40 e 59 é risco médio", () => {
      expect(highPotentialService.determineRiskOfLeaving(fatores({ engagement: 45 }))).toBe("medium");
      expect(highPotentialService.determineRiskOfLeaving(fatores({ engagement: 59 }))).toBe("medium");
    });

    it("engajamento a partir de 60 é risco baixo", () => {
      expect(highPotentialService.determineRiskOfLeaving(fatores({ engagement: 60 }))).toBe("low");
    });
  });

  describe("recomendação", () => {
    it("nota alta com risco baixo vira Star Player", () => {
      expect(highPotentialService.generateRecommendation(85, completo(80), "low")).toContain("Star Player");
    });

    it("nota alta com risco alto pede retenção urgente", () => {
      expect(highPotentialService.generateRecommendation(85, completo(80), "high")).toContain("urgente");
    });

    it("faixas de 70, 60 e abaixo têm textos distintos", () => {
      const a = highPotentialService.generateRecommendation(72, completo(70), "low");
      const b = highPotentialService.generateRecommendation(62, completo(60), "low");
      const c = highPotentialService.generateRecommendation(40, completo(40), "low");
      expect(new Set([a, b, c]).size).toBe(3);
      expect(a).toContain("Alto potencial");
    });
  });

  describe("métricas de quem foi identificado", () => {
    const perfil = { id: "u1", display_name: "Ana", quests_completed: 3, streak: 4, best_streak: 9 };
    const haSeteDias = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const haQuarentaDias = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();

    beforeEach(() => db.reset());

    it("taxa de entrega no prazo usa as tarefas concluídas reais", async () => {
      db.set("profiles", perfil);
      db.set("task_scores", [{ is_late: false }, { is_late: false }, { is_late: true }, { is_late: false }]);

      const metricas = await highPotentialService.getUserMetrics("u1");

      expect(metricas.taskOnTimeRate).toBe(75);
    });

    it("sem tarefa concluída a taxa é 0, não um valor fixo", async () => {
      db.set("profiles", perfil);
      db.set("task_scores", []);

      await expect(highPotentialService.getUserMetrics("u1")).resolves.toMatchObject({ taskOnTimeRate: 0 });
    });

    it("feedbacks enviados entram no engagement", async () => {
      db.set("profiles", perfil);
      db.set("feedback_requests", [{ id: "f1" }, { id: "f2" }]);

      const metricas = await highPotentialService.getUserMetrics("u1");
      const fatores = highPotentialService.calculateFactorScores(metricas);

      expect(metricas.feedbacksGiven).toBe(2);
      // (0 kudos * 5) + (0 * 3) + (2 * 5) + (0 * 5) + (avgMood 3/5 * 20) = 22
      expect(fatores.engagement).toBe(22);
    });

    it("XP dos últimos 30 dias vem do extrato, ignorando o que é mais antigo", async () => {
      db.set("profiles", perfil);
      db.set("economy_grants", [{ amount: 40, created_at: haSeteDias }, { amount: 60, created_at: haQuarentaDias }]);

      await expect(highPotentialService.getUserMetrics("u1")).resolves.toMatchObject({ xpGained30Days: 40 });
    });
  });

  describe("top high potentials", () => {
    it("filtra quem está abaixo de 60 e respeita o limite", async () => {
      const spy = vi.spyOn(highPotentialService, "identifyHighPotentials").mockResolvedValue([
        { overallScore: 90 } as any, { overallScore: 61 } as any, { overallScore: 59 } as any, { overallScore: 88 } as any,
      ]);

      const top = await highPotentialService.getTopHighPotentials(1);

      expect(top).toHaveLength(1);
      expect(top[0].overallScore).toBe(90);
      spy.mockRestore();
    });

    it("não devolve ninguém quando todos estão abaixo de 60", async () => {
      const spy = vi.spyOn(highPotentialService, "identifyHighPotentials").mockResolvedValue([
        { overallScore: 10 } as any, { overallScore: 59 } as any,
      ]);

      await expect(highPotentialService.getTopHighPotentials()).resolves.toEqual([]);
      spy.mockRestore();
    });
  });
});
