import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({}),
    auth: { getUser: async () => ({ data: { user: { id: "gestor" } } }) },
  },
}));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock("@/services/profilesService", () => ({ PROFILE_SAFE_COLUMNS: "id, display_name, avatar_url, level, xp" }));

const { oneOnOnePreparationService, computeChurnRisk } = await import("@/services/oneOnOnePreparationService");

type Ctx = Parameters<typeof oneOnOnePreparationService.generatePreparation>[0];

const diasAtras = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

const base: Ctx = {
  employee: { id: "e1", name: "Ana" },
  lastCheckin: null,
  recentPulses: [],
  goals: [],
  pdiProgress: null,
  recentKudos: [],
  competencyGaps: [],
};

const contexto = (over: Partial<Ctx> = {}): Ctx => ({ ...base, ...over }) as Ctx;

const topicos = (ctx: Ctx) => oneOnOnePreparationService.generatePreparation(ctx).suggestedAgenda.map((a) => a.topic);

describe("oneOnOnePreparationService.generatePreparation", () => {
  it("sempre oferece a conversa periódica de carreira", () => {
    const p = oneOnOnePreparationService.generatePreparation(contexto());
    expect(p.suggestedAgenda.some((a) => a.topic === "Crescimento e Carreira")).toBe(true);
  });

  it("humor baixo entra na agenda com prioridade alta e gera alerta", () => {
    const ctx = contexto({
      recentPulses: [
        { date: diasAtras(1), mood: 1 },
        { date: diasAtras(5), mood: 2 },
        { date: diasAtras(9), mood: 2 },
      ],
    });

    const p = oneOnOnePreparationService.generatePreparation(ctx);
    const bemEstar = p.suggestedAgenda.find((a) => a.topic === "Bem-estar e Sentimentos");

    expect(bemEstar?.priority).toBe("high");
    expect(p.warningFlags.some((f) => f.includes("Humor baixo"))).toBe(true);
  });

  it("humor bom não abre pauta de bem-estar e vira ponto positivo", () => {
    const ctx = contexto({ recentPulses: [{ date: diasAtras(1), mood: 5 }, { date: diasAtras(3), mood: 4 }] });
    const p = oneOnOnePreparationService.generatePreparation(ctx);

    expect(p.suggestedAgenda.some((a) => a.topic === "Bem-estar e Sentimentos")).toBe(false);
    expect(p.talkingPoints.some((t) => t.includes("bom humor"))).toBe(true);
  });

  it("tendência de queda abre bem-estar mesmo com média razoável", () => {
    const ctx = contexto({
      recentPulses: [{ date: diasAtras(1), mood: 2 }, { date: diasAtras(9), mood: 5 }],
    });
    const p = oneOnOnePreparationService.generatePreparation(ctx);
    expect(p.suggestedAgenda.some((a) => a.topic === "Bem-estar e Sentimentos")).toBe(true);
  });

  it("comentário negativo com humor baixo aparece no alerta", () => {
    const ctx = contexto({
      recentPulses: [{ date: diasAtras(1), mood: 1, comment: "exausto com o volume" }],
    });
    const p = oneOnOnePreparationService.generatePreparation(ctx);
    expect(p.warningFlags.some((f) => f.includes("exausto com o volume"))).toBe(true);
  });

  it("ações pendentes do último 1:1 entram na pauta e no follow-up", () => {
    const ctx = contexto({
      lastCheckin: {
        date: diasAtras(3),
        mood: 4,
        actionItems: [
          { text: "Enviar proposta", completed: false },
          { text: "Revisar contrato", completed: true },
        ],
      },
    });

    const p = oneOnOnePreparationService.generatePreparation(ctx);
    const acompanhamento = p.suggestedAgenda.find((a) => a.topic === "Acompanhamento de Ações");

    expect(acompanhamento?.reason).toContain("1 ação");
    expect(p.followUpFromLast).toEqual(["Enviar proposta"]);
  });

  it("último 1:1 há mais de 14 dias gera alerta", () => {
    const ctx = contexto({ lastCheckin: { date: diasAtras(20), mood: 4, actionItems: [] } });
    const p = oneOnOnePreparationService.generatePreparation(ctx);
    expect(p.warningFlags.some((f) => f.includes("dias desde o último 1:1"))).toBe(true);
  });

  it("1:1 recente não gera alerta de tempo", () => {
    const ctx = contexto({ lastCheckin: { date: diasAtras(2), mood: 4, actionItems: [] } });
    const p = oneOnOnePreparationService.generatePreparation(ctx);
    expect(p.warningFlags.some((f) => f.includes("desde o último 1:1"))).toBe(false);
  });

  // O esperado depende do dia do trimestre (0% no primeiro dia); sem fixar o relógio o teste falha na virada.
  it("meta muito atrasada vira OKR em risco", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-15T12:00:00Z"));
    try {
      const ctx = contexto({ goals: [{ title: "Vendas Q4", progress: 5, status: "active" }] });
      const p = oneOnOnePreparationService.generatePreparation(ctx);

      expect(p.suggestedAgenda.some((a) => a.topic === "OKRs em Risco")).toBe(true);
      expect(p.warningFlags.some((f) => f.includes("Vendas Q4"))).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("meta em 100% vira comemoração, nunca risco", () => {
    const ctx = contexto({ goals: [{ title: "Vendas Q4", progress: 100, status: "completed" }] });
    const p = oneOnOnePreparationService.generatePreparation(ctx);

    expect(p.suggestedAgenda.some((a) => a.topic === "OKRs em Risco")).toBe(false);
    expect(p.talkingPoints).toContain("Celebrar metas atingidas!");
  });

  it("PDI atrasado entra na pauta; PDI quase concluído vira destaque", () => {
    const atrasado = contexto({
      pdiProgress: { planTitle: "Liderança", completedActions: 1, totalActions: 4, overdueActions: 2 },
    });
    const pAtrasado = oneOnOnePreparationService.generatePreparation(atrasado);
    expect(pAtrasado.suggestedAgenda.some((a) => a.topic === "Plano de Desenvolvimento")).toBe(true);
    expect(pAtrasado.warningFlags.some((f) => f.includes("atrasada"))).toBe(true);

    const quase = contexto({
      pdiProgress: { planTitle: "Liderança", completedActions: 4, totalActions: 5, overdueActions: 0 },
    });
    const pQuase = oneOnOnePreparationService.generatePreparation(quase);
    expect(pQuase.positiveHighlights.some((h) => h.includes("PDI"))).toBe(true);
  });

  it("PDI sem ações não divide por zero nem entra na pauta", () => {
    const ctx = contexto({ pdiProgress: { planTitle: "x", completedActions: 0, totalActions: 0, overdueActions: 0 } });
    const p = oneOnOnePreparationService.generatePreparation(ctx);
    expect(p.suggestedAgenda.some((a) => a.topic === "Plano de Desenvolvimento")).toBe(false);
    expect(p.positiveHighlights.every((h) => !h.includes("NaN"))).toBe(true);
  });

  it("lacunas de competência entram como pauta de baixa prioridade", () => {
    const ctx = contexto({ competencyGaps: ["Negociação", "Inglês", "Excel", "Liderança"] });
    const p = oneOnOnePreparationService.generatePreparation(ctx);

    const comp = p.suggestedAgenda.find((a) => a.topic === "Desenvolvimento de Competências");
    expect(comp?.priority).toBe("low");
    expect(comp?.reason).toContain("Negociação, Inglês, Excel");
    expect(comp?.reason).not.toContain("Liderança");
  });

  it("elogios recentes viram destaque, no máximo dois trechos", () => {
    const ctx = contexto({
      recentKudos: [
        { message: "Ótima apresentação", from: "Bruno", date: diasAtras(1) },
        { message: "Ajudou a equipe", from: "Carla", date: diasAtras(2) },
        { message: "Sempre disponível", from: "Davi", date: diasAtras(3) },
      ],
    });
    const p = oneOnOnePreparationService.generatePreparation(ctx);
    const destaques = p.positiveHighlights.filter((h) => h.includes('"'));

    expect(destaques).toHaveLength(2);
    expect(p.positiveHighlights.some((h) => h.includes("3 reconhecimento"))).toBe(true);
  });

  it("9-box Top Talent vira destaque e pauta de crescimento acelerado", () => {
    const ctx = contexto({ nineBoxPosition: { performance: 5, potential: 5, quadrant: "Top Talent" } });
    const p = oneOnOnePreparationService.generatePreparation(ctx);

    expect(p.positiveHighlights.some((h) => h.includes("Top Talent"))).toBe(true);
    expect(p.talkingPoints).toContain("Discutir oportunidades de crescimento acelerado");
  });

  it("9-box Risk gera alerta com sugestão de suporte", () => {
    const ctx = contexto({ nineBoxPosition: { performance: 1, potential: 1, quadrant: "Risk" } });
    const p = oneOnOnePreparationService.generatePreparation(ctx);
    expect(p.warningFlags.some((f) => f.includes("PIP"))).toBe(true);
  });

  it("agenda sai ordenada: alta, média e baixa prioridade", () => {
    const ctx = contexto({
      recentPulses: [{ date: diasAtras(1), mood: 1 }],
      goals: [{ title: "Meta X", progress: 0, status: "active" }],
      competencyGaps: ["Negociação"],
    });
    const p = oneOnOnePreparationService.generatePreparation(ctx);
    const ordem = p.suggestedAgenda.map((a) => a.priority);

    expect(ordem).toEqual([...ordem].sort((a, b) => ({ high: 0, medium: 1, low: 2 } as any)[a] - ({ high: 0, medium: 1, low: 2 } as any)[b]));
    expect(ordem[0]).toBe("high");
  });

  it("sempre termina com uma pauta de carreira, mesmo com todo o resto preenchido", () => {
    const ctx = contexto({
      recentPulses: [{ date: diasAtras(1), mood: 1 }],
      goals: [{ title: "Meta", progress: 0, status: "active" }],
      competencyGaps: ["X"],
    });
    const carreira = topicos(ctx).filter((t) => t === "Crescimento e Carreira");
    expect(carreira).toHaveLength(1);
  });
});

describe("risco de desengajamento (heurística local)", () => {
  it("colaborador sem contato e sem reconhecimento já pontua", () => {
    const risco = computeChurnRisk(contexto());
    expect(risco.score).toBeGreaterThanOrEqual(30);
    expect(risco.factors.some((f) => f.includes("Nenhum 1:1"))).toBe(true);
    expect(risco.factors.some((f) => f.includes("reconhecimento"))).toBe(true);
  });

  it("humor muito baixo em queda com PDI atrasado satura o alerta alto", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-15T12:00:00Z"));
    try {
    const risco = computeChurnRisk(contexto({
      recentPulses: [
        { date: diasAtras(1), mood: 1 },
        { date: diasAtras(8), mood: 5 },
      ],
      pdiProgress: { planTitle: "Liderança", completedActions: 1, totalActions: 5, overdueActions: 4 },
      goals: [
        { title: "Meta A", progress: 0, status: "active" },
        { title: "Meta B", progress: 5, status: "active" },
      ],
    }));

    expect(risco.score).toBeGreaterThanOrEqual(60);
    expect(risco.factors.some((f) => f.includes("Humor em queda"))).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("contexto saudável fica abaixo do limiar e não abre pauta", () => {
    const ctx = contexto({
      recentPulses: [{ date: diasAtras(1), mood: 5 }, { date: diasAtras(4), mood: 5 }],
      lastCheckin: { date: diasAtras(3), mood: 5, actionItems: [] },
      goals: [{ title: "Meta ok", progress: 100, status: "completed" }],
      recentKudos: [{ message: "Bom trabalho", from: "Gestor", date: diasAtras(2) }],
    });

    expect(computeChurnRisk(ctx).score).toBe(0);
    expect(topicos(ctx)).not.toContain("Risco de Desengajamento");
  });

  it("risco alto entra na agenda como prioridade alta e vira alerta", () => {
    const ctx = contexto({ churnRisk: { score: 78, factors: ["Humor em queda", "45 dias sem 1:1"] } });
    const p = oneOnOnePreparationService.generatePreparation(ctx);
    const pauta = p.suggestedAgenda.find((a) => a.topic === "Risco de Desengajamento");

    expect(pauta?.priority).toBe("high");
    expect(p.warningFlags.some((f) => f.includes("78/100"))).toBe(true);
  });

  it("risco médio entra como prioridade média e não vira alerta", () => {
    const ctx = contexto({ churnRisk: { score: 42, factors: ["3 metas abaixo do esperado"] } });
    const p = oneOnOnePreparationService.generatePreparation(ctx);
    const pauta = p.suggestedAgenda.find((a) => a.topic === "Risco de Desengajamento");

    expect(pauta?.priority).toBe("medium");
    expect(p.warningFlags.some((f) => f.includes("desengajamento"))).toBe(false);
  });
});
