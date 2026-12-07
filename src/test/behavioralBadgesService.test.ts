import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { behavioralBadgesService } from "@/services/behavioralBadges";

const db = vi.hoisted(() => {
  const state: any = {
    porTabela: new Map<string, any>(),
    calls: [] as any[],
    erros: new Map<string, any>(),
    erroNoFrom: null as any,
  };
  const resposta = (tabela: string) => {
    const erro = state.erros.get(tabela);
    if (erro) return { data: null, count: null, error: erro };
    return state.porTabela.get(tabela) ?? { data: [], count: 0, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "not", "or", "order", "insert", "update", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = () => Promise.resolve(resposta(tabela));
    b.then = (ok: any, err: any) => Promise.resolve(resposta(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => {
      if (state.erroNoFrom) throw state.erroNoFrom;
      return builder(t);
    },
    definir: (t: string, r: any) => state.porTabela.set(t, r),
    comErro: (t: string, e: any) => state.erros.set(t, e),
  };
});

const espiao = vi.hoisted(() => ({ apiError: vi.fn(), info: vi.fn() }));
const conquistas = vi.hoisted(() => ({ unlockAchievement: vi.fn() }));
const haptico = vi.hoisted(() => ({ triggerHaptic: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: espiao.apiError, info: espiao.info } }));
vi.mock("@/services/achievementsService", () => ({ achievementsService: conquistas }));
vi.mock("@/hooks/useHaptics", () => ({ triggerHaptic: haptico.triggerHaptic }));

/** Segunda-feira de referência, para o cálculo de semanas ser previsível. */
const DOMINGO = new Date("2026-12-13T12:00:00Z");

beforeEach(() => {
  db.state.porTabela.clear();
  db.state.erros.clear();
  db.state.calls.length = 0;
  espiao.apiError.mockClear();
  espiao.info.mockClear();
  conquistas.unlockAchievement.mockReset();
  haptico.triggerHaptic.mockReset();
  vi.useFakeTimers();
  vi.setSystemTime(DOMINGO);
});

afterEach(() => {
  vi.useRealTimers();
});

/** Semana que começa `n` semanas antes da semana corrente. */
function diasDaSemana(n: number, dia = 1): string {
  const d = new Date(DOMINGO);
  d.setDate(d.getDate() - n * 7 - (d.getDay() - dia));
  d.setHours(10, 0, 0, 0);
  return d.toISOString();
}

describe("behavioralBadgesService.getUserMetrics", () => {
  it("conta feedbacks dados e recebidos", async () => {
    db.definir("kudos", { count: 12, error: null });

    const m = await behavioralBadgesService.getUserMetrics("u1");

    expect(m.userId).toBe("u1");
    expect(m.feedbacksGiven).toBe(12);
  });

  it("kudos consulta from_user_id e to_user_id separadamente", async () => {
    await behavioralBadgesService.getUserMetrics("u1");

    const eqs = db.state.calls.filter((c: any) => c.tabela === "kudos" && c.op === "eq").map((c: any) => c.args);
    expect(eqs).toContainEqual(["from_user_id", "u1"]);
    expect(eqs).toContainEqual(["to_user_id", "u1"]);
  });

  it("semanas consecutivas de check-in param na primeira falha", async () => {
    db.definir("checkins", {
      data: [{ completed_at: diasDaSemana(0) }, { completed_at: diasDaSemana(1) }, { completed_at: diasDaSemana(3) }],
      count: 3,
      error: null,
    });

    const m = await behavioralBadgesService.getUserMetrics("u1");

    expect(m.consecutiveCheckinsWeeks).toBe(2);
    expect(m.checkinsCompleted).toBe(3);
  });

  it("semanas consecutivas de humor seguem a mesma regra", async () => {
    db.definir("mood_entries", {
      data: [{ created_at: diasDaSemana(0) }, { created_at: diasDaSemana(1) }, { created_at: diasDaSemana(2) }],
      error: null,
    });

    const m = await behavioralBadgesService.getUserMetrics("u1");

    expect(m.consecutivePulsesWeeks).toBe(3);
    expect(m.pulsesResponded).toBe(3);
  });

  it("sem registros as semanas consecutivas são zero", async () => {
    const m = await behavioralBadgesService.getUserMetrics("u1");

    expect(m.consecutiveCheckinsWeeks).toBe(0);
    expect(m.consecutivePulsesWeeks).toBe(0);
  });

  it("separa metas concluídas, no prazo e o total", async () => {
    db.definir("goals", {
      data: [{ status: "completed" }, { status: "on_track" }, { status: "at_risk" }, { status: "completed" }],
      error: null,
    });

    const m = await behavioralBadgesService.getUserMetrics("u1");

    expect(m.goalsCompleted).toBe(2);
    expect(m.goalsOnTrack).toBe(3);
    expect(m.totalGoals).toBe(4);
  });

  it("conta ações de PDI concluídas", async () => {
    db.definir("development_plan_actions", {
      data: [{ status: "completed" }, { status: "pending" }, { status: "completed" }],
      error: null,
    });

    const m = await behavioralBadgesService.getUserMetrics("u1");

    expect(m.pdiActionsCompleted).toBe(2);
  });

  it("contabiliza check-ins antes das 8h e depois das 22h", async () => {
    db.definir("attendance_records", {
      data: [
        { check_in: new Date(2026, 11, 1, 6, 30).toISOString() },
        { check_in: new Date(2026, 11, 2, 23, 10).toISOString() },
        { check_in: new Date(2026, 11, 3, 9, 0).toISOString() },
      ],
      error: null,
    });

    const m = await behavioralBadgesService.getUserMetrics("u1");

    expect(m.earlyCheckins).toBe(1);
    expect(m.lateNightActivity).toBe(1);
  });

  it("posts e reações sociais vêm das duas consultas paralelas", async () => {
    db.definir("announcements", { count: 7, error: null });
    db.definir("activity_reactions", { count: 130, error: null });

    const m = await behavioralBadgesService.getUserMetrics("u1");

    expect(m.socialPostsCreated).toBe(7);
    expect(m.socialReactionsGiven).toBe(130);
  });

  it("erro em uma consulta não impede as demais e vai para o log", async () => {
    db.comErro("checkins", new Error("timeout"));
    db.definir("kudos", { count: 5, error: null });

    const m = await behavioralBadgesService.getUserMetrics("u1");

    expect(m.feedbacksGiven).toBe(5);
    expect(m.checkinsCompleted).toBe(0);
    expect(espiao.apiError).toHaveBeenCalledWith("getUserMetrics[2]", expect.any(Error), "behavioralBadges");
  });

  it("erro nas consultas sociais é registrado com o índice interno", async () => {
    db.comErro("announcements", new Error("sem tabela"));

    await behavioralBadgesService.getUserMetrics("u1");

    expect(espiao.apiError).toHaveBeenCalledWith("getUserMetrics[8][0]", expect.any(Error), "behavioralBadges");
  });

  it("contagens nulas viram zero", async () => {
    db.definir("kudos", { count: null, error: null });

    const m = await behavioralBadgesService.getUserMetrics("u1");

    expect(m.feedbacksGiven).toBe(0);
    expect(m.oneOnOnesAttended).toBe(0);
    expect(m.coursesCompleted).toBe(0);
    expect(m.mentorSessions).toBe(0);
    expect(m.helpfulComments).toBe(0);
    expect(m.aiCoachInteractions).toBe(0);
  });

  it("interações com o coach contam só mensagens do usuário", async () => {
    await behavioralBadgesService.getUserMetrics("u1");

    const eqs = db.state.calls.filter((c: any) => c.tabela === "ai_coach_messages" && c.op === "eq").map((c: any) => c.args);
    expect(eqs).toContainEqual(["role", "user"]);
  });

  it("atividade de fim de semana é sempre zero (não implementada no banco)", async () => {
    const m = await behavioralBadgesService.getUserMetrics("u1");

    expect(m.weekendActivity).toBe(0);
  });
});

describe("behavioralBadgesService.checkAndAwardBadges", () => {
  it("desbloqueia todos os distintivos cuja condição foi atingida", async () => {
    db.definir("kudos", { count: 100, error: null });
    conquistas.unlockAchievement.mockResolvedValue({ success: true });

    const r = await behavioralBadgesService.checkAndAwardBadges("u1");

    expect(r).toContain("feedback_champion_bronze");
    expect(r).toContain("feedback_champion_silver");
    expect(r).toContain("feedback_champion_gold");
  });

  it("não desbloqueia o que a conquista já possuía", async () => {
    db.definir("kudos", { count: 15, error: null });
    conquistas.unlockAchievement.mockResolvedValue({ success: false });

    await expect(behavioralBadgesService.checkAndAwardBadges("u1")).resolves.toEqual([]);
  });

  it("vibração forte para raridades épicas e lendárias, média para o resto", async () => {
    db.definir("kudos", { count: 100, error: null });
    conquistas.unlockAchievement.mockResolvedValue({ success: true });

    await behavioralBadgesService.checkAndAwardBadges("u1");

    expect(haptico.triggerHaptic).toHaveBeenCalledWith("heavy");
    expect(haptico.triggerHaptic).toHaveBeenCalledWith("medium");
  });

  it("sem métricas suficientes não desbloqueia nada", async () => {
    conquistas.unlockAchievement.mockResolvedValue({ success: true });

    await expect(behavioralBadgesService.checkAndAwardBadges("u1")).resolves.toEqual([]);
    expect(conquistas.unlockAchievement).not.toHaveBeenCalled();
  });

  it("erro na consulta de métricas vira lista vazia em vez de quebrar a navegação", async () => {
    const erro = new Error("boom");
    conquistas.unlockAchievement.mockImplementation(() => { throw erro; });
    db.definir("kudos", { count: 100, error: null });

    await expect(behavioralBadgesService.checkAndAwardBadges("u1")).resolves.toEqual([]);
    expect(espiao.apiError).toHaveBeenCalledWith("checkAndAwardBadges", erro, "behavioralBadges");
  });

  it("registra no log cada distintivo desbloqueado", async () => {
    db.definir("kudos", { count: 10, error: null });
    conquistas.unlockAchievement.mockResolvedValue({ success: true });

    await behavioralBadgesService.checkAndAwardBadges("u1");

    expect(espiao.info).toHaveBeenCalledWith(
      expect.stringContaining("Feedback Champion Bronze"),
      "behavioralBadges",
    );
  });
});

describe("behavioralBadgesService.syncBadgesToDatabase", () => {
  it("cria só os distintivos que ainda não existem", async () => {
    db.definir("achievements", { data: { id: "a1" }, error: null });

    await behavioralBadgesService.syncBadgesToDatabase();

    const inserts = db.state.calls.filter((c: any) => c.tabela === "achievements" && c.op === "insert");
    expect(inserts).toHaveLength(0);
  });

  it("insere o distintivo ausente com recompensas", async () => {
    db.definir("achievements", { data: null, error: null });

    await behavioralBadgesService.syncBadgesToDatabase();

    const inserts = db.state.calls.filter((c: any) => c.tabela === "achievements" && c.op === "insert");
    expect(inserts.length).toBeGreaterThan(0);
    expect(inserts[0].args[0]).toMatchObject({
      key: "feedback_champion_bronze",
      name: "Feedback Champion Bronze",
      xp_reward: 50,
      coin_reward: 25,
    });
  });

  it("erro não propaga: registra no log", async () => {
    const erro = new Error("sem permissao");
    db.state.erroNoFrom = erro;

    await expect(behavioralBadgesService.syncBadgesToDatabase()).resolves.toBeUndefined();
    expect(espiao.apiError).toHaveBeenCalledWith("syncBadgesToDatabase", erro, "behavioralBadges");

    db.state.erroNoFrom = null;
  });
});

describe("behavioralBadgesService.getBadgesByCategory", () => {
  it("agrupa todos os distintivos por categoria", () => {
    const r = behavioralBadgesService.getBadgesByCategory();

    expect(Object.keys(r).length).toBeGreaterThan(0);
    expect(r.feedback.map((b: any) => b.key)).toEqual([
      "feedback_champion_bronze",
      "feedback_champion_silver",
      "feedback_champion_gold",
    ]);
    expect(r.lifestyle.map((b: any) => b.key)).toEqual(["early_bird", "night_owl"]);
  });

  it("nenhum grupo fica vazio", () => {
    const r = behavioralBadgesService.getBadgesByCategory();

    Object.values(r).forEach((lista: any) => expect(lista.length).toBeGreaterThan(0));
  });

  it("todos os distintivos têm chave única", () => {
    const r = behavioralBadgesService.getBadgesByCategory();
    const chaves = Object.values(r).flat().map((b: any) => b.key);

    expect(new Set(chaves).size).toBe(chaves.length);
  });
});

describe("distintivos comportamentais — regras de desbloqueio", () => {
  const zerado = {
    userId: "u1",
    feedbacksGiven: 0,
    feedbacksReceived: 0,
    checkinsCompleted: 0,
    consecutiveCheckinsWeeks: 0,
    pulsesResponded: 0,
    consecutivePulsesWeeks: 0,
    oneOnOnesAttended: 0,
    goalsCompleted: 0,
    goalsOnTrack: 0,
    totalGoals: 0,
    coursesCompleted: 0,
    pdiActionsCompleted: 0,
    socialPostsCreated: 0,
    socialReactionsGiven: 0,
    earlyCheckins: 0,
    lateNightActivity: 0,
    weekendActivity: 0,
    helpfulComments: 0,
    mentorSessions: 0,
  };

  async function condicoes() {
    const mod = await import("@/services/behavioralBadges/badges");
    return Object.fromEntries(mod.BEHAVIORAL_BADGES.map((b) => [b.key, b]));
  }

  it("feedback: 10, 50 e 100 feedbacks dados", async () => {
    const b = await condicoes();
    const m = { ...zerado };

    m.feedbacksGiven = 9;
    expect(b.feedback_champion_bronze.condition(m as any)).toBe(false);
    m.feedbacksGiven = 10;
    expect(b.feedback_champion_bronze.condition(m as any)).toBe(true);

    m.feedbacksGiven = 49;
    expect(b.feedback_champion_silver.condition(m as any)).toBe(false);
    m.feedbacksGiven = 50;
    expect(b.feedback_champion_silver.condition(m as any)).toBe(true);

    m.feedbacksGiven = 99;
    expect(b.feedback_champion_gold.condition(m as any)).toBe(false);
    m.feedbacksGiven = 100;
    expect(b.feedback_champion_gold.condition(m as any)).toBe(true);
  });

  it("check-in: 4 semanas consecutivas", async () => {
    const b = await condicoes();
    const m = { ...zerado, consecutiveCheckinsWeeks: 3 };

    expect(b.checkin_regular.condition(m as any)).toBe(false);
    m.consecutiveCheckinsWeeks = 4;
    expect(b.checkin_regular.condition(m as any)).toBe(true);
  });

  it("madrugador exige 10 check-ins antes das 8h", async () => {
    const b = await condicoes();
    const m = { ...zerado, earlyCheckins: 9 };

    expect(b.early_bird.condition(m as any)).toBe(false);
    m.earlyCheckins = 10;
    expect(b.early_bird.condition(m as any)).toBe(true);
  });

  it("influenciador exige posts E reações", async () => {
    const b = await condicoes();

    expect(b.social_influencer.condition({ ...zerado, socialPostsCreated: 25, socialReactionsGiven: 99 } as any)).toBe(false);
    expect(b.social_influencer.condition({ ...zerado, socialPostsCreated: 25, socialReactionsGiven: 100 } as any)).toBe(true);
  });

  it("cada distintivo tem nome, ícone, categoria e recompensas válidas", async () => {
    const b = await condicoes();

    Object.values(b).forEach((badge: any) => {
      expect(badge.name).toBeTruthy();
      expect(badge.icon).toBeTruthy();
      expect(badge.category).toBeTruthy();
      expect(badge.xpReward).toBeGreaterThan(0);
      expect(badge.coinReward).toBeGreaterThan(0);
      expect(["common", "rare", "epic", "legendary"]).toContain(badge.rarity);
    });
  });
});
