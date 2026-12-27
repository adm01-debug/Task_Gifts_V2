import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { engagementReportsService } from "@/services/engagementReportsService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (tabela: string) => {
    const f = state.filas.get(tabela);
    if (f && f.length > 0) return f.shift();
    return { data: null, count: 0, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "gte", "lte", "not", "eq", "in"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.then = (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    ops: (t: string, op: string) => state.calls.filter((c: any) => c.tabela === t && c.op === op),
    daTabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-15T12:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("engagementReportsService.getCompletionTrend", () => {
  it("devolve um ponto por mês, do mais antigo ao atual", async () => {
    // 3 meses x 2 consultas: started e completed, em ordem
    db.ler(
      "trail_enrollments",
      { count: 1 }, { count: 1 },
      { count: 2 }, { count: 2 },
      { count: 10 }, { count: 4 },
    );
    db.ler(
      "quest_assignments",
      { count: 5 }, { count: 5 },
      { count: 5 }, { count: 5 },
      { count: 20 }, { count: 5 },
    );

    const r = await engagementReportsService.getCompletionTrend(3);

    expect(r).toHaveLength(3);
    expect(r[2]).toMatchObject({ completed: 4, started: 10 });
  });

  it("abandono são as tarefas iniciadas e não concluídas no mês", async () => {
    db.ler("trail_enrollments", { count: 1 }, { count: 1 });
    db.ler("quest_assignments", { count: 10 }, { count: 6 });

    const [ponto] = await engagementReportsService.getCompletionTrend(1);

    // Sem fator arbitrário: 10 iniciadas - 6 concluídas = 4.
    expect(ponto.abandoned).toBe(4);
  });

  it("nunca reporta abandono negativo", async () => {
    db.ler("trail_enrollments", { count: 0 }, { count: 0 });
    db.ler("quest_assignments", { count: 2 }, { count: 9 });

    const [ponto] = await engagementReportsService.getCompletionTrend(1);

    expect(ponto.abandoned).toBe(0);
  });

  it("contagens nulas viram zero", async () => {
    db.ler("trail_enrollments", { count: null }, { count: null });
    db.ler("quest_assignments", { count: null }, { count: null });

    const [ponto] = await engagementReportsService.getCompletionTrend(1);

    expect(ponto).toMatchObject({ started: 0, completed: 0, abandoned: 0 });
  });

  it("rótulos dos meses em português, abreviados", async () => {
    db.ler("trail_enrollments", { count: 1 }, { count: 1 });
    db.ler("quest_assignments", { count: 1 }, { count: 1 });

    const r = await engagementReportsService.getCompletionTrend(2);

    expect(r.map((p) => p.month)).toEqual(["nov", "dez"]);
  });

  it("concluídas ignoram registros sem completed_at", async () => {
    db.ler("trail_enrollments", { count: 1 }, { count: 1 });
    db.ler("quest_assignments", { count: 1 }, { count: 1 });

    await engagementReportsService.getCompletionTrend(1);

    const nots = db.ops("trail_enrollments", "not");
    expect(nots[0].args).toEqual(["completed_at", "is", null]);
  });
});

describe("engagementReportsService.getDepartmentPerformance", () => {
  it("sem departamentos devolve lista vazia", async () => {
    db.ler("departments", { data: null });

    await expect(engagementReportsService.getDepartmentPerformance()).resolves.toEqual([]);
    expect(db.daTabela("team_members")).toHaveLength(0);
  });

  it("departamento sem membros é omitido", async () => {
    db.ler("departments", { data: [{ id: "d1", name: "Comercial" }] });
    db.ler("team_members", { data: [] });

    await expect(engagementReportsService.getDepartmentPerformance()).resolves.toEqual([]);
  });

  it("calcula conclusão, pontualidade e tempo médio", async () => {
    db.ler("departments", { data: [{ id: "d1", name: "Comercial" }] });
    db.ler("team_members", { data: [{ user_id: "u1" }, { user_id: "u2" }] });
    db.ler("trail_enrollments", { count: 8 }, { count: 6 });
    db.ler("attendance_records", { data: [{ is_punctual: true }, { is_punctual: true }, { is_punctual: false }, { is_punctual: true }] });
    db.ler("module_progress", {
      data: [
        { started_at: "2026-12-01T10:00:00Z", completed_at: "2026-12-01T12:00:00Z" },
        { started_at: "2026-12-02T10:00:00Z", completed_at: "2026-12-02T14:00:00Z" },
      ],
    });

    const [r] = await engagementReportsService.getDepartmentPerformance();

    expect(r.name).toBe("Comercial");
    expect(r.completion).toBe(75);
    expect(r.engagement).toBe(75);
    expect(r.avgTime).toBe(3);
  });

  it("sem módulos concluídos o tempo médio é zero", async () => {
    db.ler("departments", { data: [{ id: "d1", name: "RH" }] });
    db.ler("team_members", { data: [{ user_id: "u1" }] });
    db.ler("trail_enrollments", { count: 2 }, { count: 1 });
    db.ler("attendance_records", { data: [] });
    db.ler("module_progress", { data: [] });

    const [r] = await engagementReportsService.getDepartmentPerformance();

    expect(r.avgTime).toBe(0);
    expect(r.engagement).toBe(0);
  });

  it("módulos sem data de início não somam tempo", async () => {
    db.ler("departments", { data: [{ id: "d1", name: "RH" }] });
    db.ler("team_members", { data: [{ user_id: "u1" }] });
    db.ler("trail_enrollments", { count: 1 }, { count: 0 });
    db.ler("attendance_records", { data: [{ is_punctual: true }] });
    db.ler("module_progress", { data: [{ started_at: null, completed_at: "2026-12-01T12:00:00Z" }] });

    const [r] = await engagementReportsService.getDepartmentPerformance();

    expect(r.avgTime).toBe(0);
  });

  it("sem inscrições a taxa de conclusão é zero", async () => {
    db.ler("departments", { data: [{ id: "d1", name: "RH" }] });
    db.ler("team_members", { data: [{ user_id: "u1" }] });
    db.ler("trail_enrollments", { count: 0 }, { count: 0 });
    db.ler("attendance_records", { data: [{ is_punctual: false }] });
    db.ler("module_progress", { data: [] });

    const [r] = await engagementReportsService.getDepartmentPerformance();

    expect(r.completion).toBe(0);
  });
});

describe("engagementReportsService.getQuestDifficultyDistribution", () => {
  it("devolve percentual por dificuldade na ordem fixa", async () => {
    db.ler("custom_quests", {
      data: [
        { difficulty: "easy" }, { difficulty: "easy" },
        { difficulty: "medium" },
        { difficulty: "hard" }, { difficulty: "hard" }, { difficulty: "hard" },
        { difficulty: "expert" },
      ],
    });

    const r = await engagementReportsService.getQuestDifficultyDistribution();

    expect(r.map((x) => x.name)).toEqual(["Fácil", "Médio", "Difícil", "Expert"]);
    expect(r.map((x) => x.value)).toEqual([29, 14, 43, 14]);
    expect(r[0].color).toBe("#10b981");
  });

  it("sem perguntas devolve tudo zerado", async () => {
    db.ler("custom_quests", { data: null });

    const r = await engagementReportsService.getQuestDifficultyDistribution();

    expect(r.every((x) => x.value === 0)).toBe(true);
  });

  it("dificuldade fora do padrão é ignorada", async () => {
    db.ler("custom_quests", { data: [{ difficulty: "easy" }, { difficulty: "impossivel" }] });

    const r = await engagementReportsService.getQuestDifficultyDistribution();

    expect(r.reduce((a, x) => a + x.value, 0)).toBe(50);
  });

  it("só considera missões ativas", async () => {
    db.ler("custom_quests", { data: [] });

    await engagementReportsService.getQuestDifficultyDistribution();

    expect(db.ops("custom_quests", "eq")[0].args).toEqual(["status", "active"]);
  });
});

describe("engagementReportsService.getWeeklyEngagement", () => {
  it("cobre os 7 dias da semana, de domingo a sábado", async () => {
    db.ler("quest_assignments", ...Array(7).fill({ count: 0 }));
    db.ler("module_progress", ...Array(7).fill({ count: 0 }));

    const r = await engagementReportsService.getWeeklyEngagement();

    expect(r.map((d) => d.day)).toEqual(["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]);
    expect(r).toHaveLength(7);
  });

  it("horas do dia vêm da duração cadastrada do módulo, não de estimativa", async () => {
    db.ler("quest_assignments", { count: 4 }, ...Array(6).fill({ count: 0 }));
    db.ler(
      "module_progress",
      { count: 1 },
      { data: [{ module_id: "m1", trail_modules: { duration_minutes: 90 } }] },
      ...Array(12).fill({ count: 0, data: [] }),
    );

    const [domingo] = await engagementReportsService.getWeeklyEngagement();

    expect(domingo.hours).toBe(1.5);
    expect(domingo.quests).toBe(4);
  });

  it("contagens nulas não viram NaN", async () => {
    db.ler("quest_assignments", ...Array(7).fill({ count: null }));
    db.ler("module_progress", ...Array(7).fill({ count: null }));

    const r = await engagementReportsService.getWeeklyEngagement();

    expect(r.every((d) => d.hours === 0 && d.quests === 0)).toBe(true);
  });
});

describe("engagementReportsService.getTopQuests", () => {
  it("sem conclusões devolve lista vazia", async () => {
    db.ler("quest_assignments", { data: [] });

    await expect(engagementReportsService.getTopQuests()).resolves.toEqual([]);
  });

  it("ordena por conclusões e limita ao pedido", async () => {
    db.ler("quest_assignments", {
      data: [
        { quest_id: "a", started_at: null, completed_at: "2026-12-01T10:00:00Z" },
        { quest_id: "b", started_at: null, completed_at: "2026-12-01T10:00:00Z" },
        { quest_id: "b", started_at: null, completed_at: "2026-12-01T10:00:00Z" },
        { quest_id: "c", started_at: null, completed_at: "2026-12-01T10:00:00Z" },
        { quest_id: "c", started_at: null, completed_at: "2026-12-01T10:00:00Z" },
        { quest_id: "c", started_at: null, completed_at: "2026-12-01T10:00:00Z" },
      ],
    });
    db.ler("custom_quests", {
      data: [
        { id: "a", title: "Missão A" },
        { id: "b", title: "Missão B" },
        { id: "c", title: "Missão C" },
      ],
    });

    const r = await engagementReportsService.getTopQuests(2);

    expect(r.map((q) => q.id)).toEqual(["c", "b"]);
    expect(r[0].name).toBe("Missão C");
    expect(r[0].completions).toBe(3);
  });

  it("tempo médio formatado em horas", async () => {
    db.ler("quest_assignments", {
      data: [
        { quest_id: "a", started_at: "2026-12-01T10:00:00Z", completed_at: "2026-12-01T13:00:00Z" },
        { quest_id: "a", started_at: "2026-12-02T10:00:00Z", completed_at: "2026-12-02T11:00:00Z" },
      ],
    });
    db.ler("custom_quests", { data: [{ id: "a", title: "Missão A" }] });

    const [q] = await engagementReportsService.getTopQuests(1);

    expect(q.avgTime).toBe("2.0h");
  });

  it("sem tempo registrado devolve N/A", async () => {
    db.ler("quest_assignments", { data: [{ quest_id: "a", started_at: null, completed_at: "2026-12-01T10:00:00Z" }] });
    db.ler("custom_quests", { data: [{ id: "a", title: "Missão A" }] });

    const [q] = await engagementReportsService.getTopQuests(1);

    expect(q.avgTime).toBe("N/A");
    expect(q.rating).toBeNull();
  });

  it("missão removida aparece como desconhecida", async () => {
    db.ler("quest_assignments", { data: [{ quest_id: "x", started_at: null, completed_at: "2026-12-01T10:00:00Z" }] });
    db.ler("custom_quests", { data: [] });

    const [q] = await engagementReportsService.getTopQuests(1);

    expect(q.name).toBe("Missão Desconhecida");
  });
});

describe("engagementReportsService.getStrugglingAreas", () => {
  it("sem missões ativas devolve lista vazia", async () => {
    db.ler("custom_quests", { data: null });

    await expect(engagementReportsService.getStrugglingAreas()).resolves.toEqual([]);
  });

  it("ignora missões com menos de 3 designações", async () => {
    db.ler("custom_quests", { data: [{ id: "q1", title: "A", difficulty: "easy" }] });
    db.ler("quest_assignments", { data: [{ completed_at: null }, { completed_at: null }] });

    await expect(engagementReportsService.getStrugglingAreas()).resolves.toEqual([]);
  });

  it("lista áreas com abandono de 20% ou mais, ordenadas", async () => {
    db.ler("custom_quests", {
      data: [
        { id: "q1", title: "Leve", difficulty: "easy" },
        { id: "q2", title: "Grave", difficulty: "hard" },
      ],
    });
    db.ler(
      "quest_assignments",
      { data: [{ completed_at: "x" }, { completed_at: "x" }, { completed_at: null }] },
      { data: [{ completed_at: null }, { completed_at: null }, { completed_at: "x" }, { completed_at: null }] },
    );

    const r = await engagementReportsService.getStrugglingAreas();

    expect(r.map((x) => x.name)).toEqual(["Grave", "Leve"]);
    expect(r[0].dropRate).toBe(75);
    expect(r[0].difficulty).toBe("Difícil");
    expect(r[1].dropRate).toBe(33);
  });

  it("area com abandono abaixo de 20% não aparece", async () => {
    db.ler("custom_quests", { data: [{ id: "q1", title: "Tranquila", difficulty: "medium" }] });
    db.ler("quest_assignments", {
      data: [
        { completed_at: "x" }, { completed_at: "x" }, { completed_at: "x" },
        { completed_at: "x" }, { completed_at: "x" }, { completed_at: "x" },
        { completed_at: "x" }, { completed_at: "x" }, { completed_at: "x" },
        { completed_at: null },
      ],
    });

    await expect(engagementReportsService.getStrugglingAreas()).resolves.toEqual([]);
  });

  it("limita o relatório a 5 áreas", async () => {
    const quests = Array.from({ length: 8 }, (_, i) => ({ id: `q${i}`, title: `Q${i}`, difficulty: "easy" }));
    db.ler("custom_quests", { data: quests });
    for (let i = 0; i < 8; i++) {
      db.state.filas.set("quest_assignments", [
        ...(db.state.filas.get("quest_assignments") ?? []),
        { data: [{ completed_at: null }, { completed_at: null }, { completed_at: null }] },
      ]);
    }

    const r = await engagementReportsService.getStrugglingAreas();

    expect(r).toHaveLength(5);
  });
});

describe("engagementReportsService.getEngagementMetrics", () => {
  it("módulo sem duração cadastrada não inventa horas", async () => {
    db.ler("module_progress", { count: 20 });
    db.ler("trail_enrollments", { count: 10 }, { count: 5 });
    db.ler("user_certifications", { count: 3 });
    db.ler("profiles", { count: 20 }, { count: 20 });

    const r = await engagementReportsService.getEngagementMetrics();

    expect(r.totalTrainingHours).toBe(0);
    expect(r.avgCompletionRate).toBe(50);
    expect(r.totalCertifications).toBe(3);
  });

  it("sem adesão a pontuação é zero, sem piso artificial", async () => {
    db.ler("module_progress", { count: 0 });
    db.ler("trail_enrollments", { count: 0 }, { count: 0 });
    db.ler("user_certifications", { count: 0 });
    db.ler("profiles", { count: 0 }, { count: 100 });

    const r = await engagementReportsService.getEngagementMetrics();

    expect(r.engagementScore).toBe(0);
  });

  it("adesão conta pessoas que acessaram, não linhas de ponto", async () => {
    // `last_access_at` é por pessoa: 22 dias de ponto da mesma pessoa não podem
    // virar 22 "usuários ativos" (a taxa passava de 100% da base).
    db.ler("module_progress", { count: 0 });
    db.ler("trail_enrollments", { count: 0 }, { count: 0 });
    db.ler("user_certifications", { count: 0 });
    db.ler("profiles", { count: 10 }, { count: 100 });

    const r = await engagementReportsService.getEngagementMetrics();

    expect(r.engagementScore).toBe(4);
    expect(db.ops("profiles", "gte")).toHaveLength(1);
    expect(db.daTabela("attendance_records")).toHaveLength(0);
  });

  it("pontuação nunca passa de 100", async () => {
    db.ler("module_progress", { count: 4000 });
    db.ler("trail_enrollments", { count: 10 }, { count: 10 });
    db.ler("user_certifications", { count: 0 });
    db.ler("profiles", { count: 100 }, { count: 100 });

    const r = await engagementReportsService.getEngagementMetrics();

    // 100% de conclusão (40) + 100% de atividade (40) + 0 h de treinamento (0).
    expect(r.engagementScore).toBe(80);
    expect(r.engagementScore).toBeLessThanOrEqual(100);
  });

  it("sem usuários a taxa de atividade é zero", async () => {
    db.ler("module_progress", { count: null });
    db.ler("trail_enrollments", { count: null }, { count: null });
    db.ler("user_certifications", { count: null });
    db.ler("profiles", { count: 0 }, { count: 0 });

    const r = await engagementReportsService.getEngagementMetrics();

    expect(r).toMatchObject({ totalTrainingHours: 0, avgCompletionRate: 0, totalCertifications: 0 });
  });
});
