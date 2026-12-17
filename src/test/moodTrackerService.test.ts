import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { user: { id: "u1" } as any, filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "in", "gte", "order", "upsert"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    getUser: () => Promise.resolve({ data: { user: state.user } }),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from, auth: { getUser: h.getUser } } }));

import { MOOD_FACTORS, MOOD_OPTIONS, moodTrackerService } from "@/services/moodTrackerService";

const entrada = (over: any = {}) => ({
  id: "m1", user_id: "u1", mood_score: 4, mood_emoji: "🙂", note: null,
  factors: [], is_anonymous: false, entry_date: "2026-12-08", created_at: "2026-12-08T10:00:00Z", ...over });

beforeEach(() => {
  h.state.user = { id: "u1" };
  h.state.filas.clear();
  h.state.calls.length = 0;
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-08T15:00:00Z"));
});

afterEach(() => vi.useRealTimers());

describe("constantes de humor", () => {
  it("são cinco níveis de 1 a 5", () => {
    expect(MOOD_OPTIONS.map((m) => m.score)).toEqual([1, 2, 3, 4, 5]);
  });

  it("cada nível tem emoji, rótulo e cor distintos", () => {
    expect(new Set(MOOD_OPTIONS.map((m) => m.emoji)).size).toBe(5);
    expect(new Set(MOOD_OPTIONS.map((m) => m.color)).size).toBe(5);
    expect(MOOD_OPTIONS.every((m) => m.label.length > 0)).toBe(true);
  });

  it("há dez fatores pré-definidos", () => {
    expect(MOOD_FACTORS).toHaveLength(10);
    expect(MOOD_FACTORS.map((f) => f.id)).toContain("work_life");
  });
});

describe("moodTrackerService.getTodayMood", () => {
  it("busca pelo usuário e pela data local", async () => {
    h.ler("mood_entries", { data: entrada(), error: null });

    await moodTrackerService.getTodayMood();

    const eqs = h.tabela("mood_entries").filter((x: any) => x.op === "eq").map((x: any) => x.args);
    expect(eqs).toEqual([["user_id", "u1"], ["entry_date", "2026-12-08"]]);
  });

  it("normaliza fatores ausentes", async () => {
    h.ler("mood_entries", { data: entrada({ factors: null }), error: null });

    const r = await moodTrackerService.getTodayMood();

    expect(r?.factors).toEqual([]);
  });

  it("sem registro devolve null", async () => {
    h.ler("mood_entries", { data: null, error: null });

    await expect(moodTrackerService.getTodayMood()).resolves.toBeNull();
  });

  it("sem sessão devolve null em vez de lançar", async () => {
    h.state.user = null;

    await expect(moodTrackerService.getTodayMood()).resolves.toBeNull();
    expect(h.tabela("mood_entries")).toHaveLength(0);
  });

  it("erro propaga", async () => {
    h.ler("mood_entries", { data: null, error: { message: "rls" } });

    await expect(moodTrackerService.getTodayMood()).rejects.toEqual({ message: "rls" });
  });
});

describe("moodTrackerService.getMyMoodHistory", () => {
  it("limita pela janela de dias e ordena do mais recente", async () => {
    h.ler("mood_entries", { data: [], error: null });

    await moodTrackerService.getMyMoodHistory(7);

    const c = h.tabela("mood_entries");
    expect(c.find((x: any) => x.op === "gte").args).toEqual(["entry_date", "2026-12-01"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["entry_date", { ascending: false }]);
  });

  it("padrão de 30 dias", async () => {
    h.ler("mood_entries", { data: [], error: null });

    await moodTrackerService.getMyMoodHistory();

    expect(h.tabela("mood_entries").find((x: any) => x.op === "gte").args[1]).toBe("2026-11-08");
  });

  it("normaliza fatores de todos os registros", async () => {
    h.ler("mood_entries", { data: [entrada({ factors: null }), entrada({ id: "m2", factors: ["team"] })], error: null });

    const r = await moodTrackerService.getMyMoodHistory();

    expect(r[0].factors).toEqual([]);
    expect(r[1].factors).toEqual(["team"]);
  });

  it("exige sessão", async () => {
    h.state.user = null;

    await expect(moodTrackerService.getMyMoodHistory()).rejects.toThrow("Sessão expirada");
  });

  it("erro propaga", async () => {
    h.ler("mood_entries", { data: null, error: { message: "x" } });

    await expect(moodTrackerService.getMyMoodHistory()).rejects.toEqual({ message: "x" });
  });
});

describe("moodTrackerService.submitMood", () => {
  it("grava como upsert do dia do usuário", async () => {
    h.ler("mood_entries", { data: entrada(), error: null });

    await moodTrackerService.submitMood({ mood_score: 4 });

    const up = h.tabela("mood_entries").find((x: any) => x.op === "upsert");
    expect(up.args[0]).toMatchObject({ user_id: "u1", entry_date: "2026-12-08", mood_score: 4 });
    expect(up.args[1]).toEqual({ onConflict: "user_id,entry_date" });
  });

  it("escolhe o emoji do nível quando não informado", async () => {
    h.ler("mood_entries", { data: entrada(), error: null });

    await moodTrackerService.submitMood({ mood_score: 5 });

    expect(h.tabela("mood_entries").find((x: any) => x.op === "upsert").args[0].mood_emoji).toBe("😄");
  });

  it("respeita o emoji informado", async () => {
    h.ler("mood_entries", { data: entrada(), error: null });

    await moodTrackerService.submitMood({ mood_score: 5, mood_emoji: "🤩" });

    expect(h.tabela("mood_entries").find((x: any) => x.op === "upsert").args[0].mood_emoji).toBe("🤩");
  });

  it("nível fora da tabela usa o emoji neutro", async () => {
    h.ler("mood_entries", { data: entrada(), error: null });

    await moodTrackerService.submitMood({ mood_score: 9 });

    expect(h.tabela("mood_entries").find((x: any) => x.op === "upsert").args[0].mood_emoji).toBe("😐");
  });

  it("fatores ausentes viram lista vazia", async () => {
    h.ler("mood_entries", { data: entrada(), error: null });

    await moodTrackerService.submitMood({ mood_score: 3 });

    expect(h.tabela("mood_entries").find((x: any) => x.op === "upsert").args[0].factors).toEqual([]);
  });

  it("anonimato é falso por padrão", async () => {
    h.ler("mood_entries", { data: entrada(), error: null });

    await moodTrackerService.submitMood({ mood_score: 3 });

    expect(h.tabela("mood_entries").find((x: any) => x.op === "upsert").args[0].is_anonymous).toBe(false);
  });

  it("respeita o anonimato pedido", async () => {
    h.ler("mood_entries", { data: entrada({ is_anonymous: true }), error: null });

    const r = await moodTrackerService.submitMood({ mood_score: 2, is_anonymous: true });

    expect(h.tabela("mood_entries").find((x: any) => x.op === "upsert").args[0].is_anonymous).toBe(true);
    expect(r.is_anonymous).toBe(true);
  });

  it("exige sessão", async () => {
    h.state.user = null;

    await expect(moodTrackerService.submitMood({ mood_score: 3 })).rejects.toThrow("Sessão expirada");
  });

  it("erro do banco propaga", async () => {
    h.ler("mood_entries", { data: null, error: { message: "check" } });

    await expect(moodTrackerService.submitMood({ mood_score: 3 })).rejects.toEqual({ message: "check" });
  });
});

describe("moodTrackerService.getTeamMoodStats", () => {
  it("sem departamento consulta todo mundo", async () => {
    h.ler("mood_entries", { data: [], error: null });

    await moodTrackerService.getTeamMoodStats();

    expect(h.tabela("team_members")).toHaveLength(0);
    expect(h.tabela("mood_entries").some((x: any) => x.op === "in")).toBe(false);
  });

  it("filtra pelos membros do departamento", async () => {
    h.ler("team_members", { data: [{ user_id: "a" }, { user_id: "b" }] });
    h.ler("mood_entries", { data: [], error: null });

    await moodTrackerService.getTeamMoodStats("d1");

    expect(h.tabela("team_members").find((x: any) => x.op === "eq").args).toEqual(["department_id", "d1"]);
    expect(h.tabela("mood_entries").find((x: any) => x.op === "in").args).toEqual(["user_id", ["a", "b"]]);
  });

  it("departamento vazio não filtra por usuários", async () => {
    h.ler("team_members", { data: [] });
    h.ler("mood_entries", { data: [], error: null });

    await moodTrackerService.getTeamMoodStats("d1");

    expect(h.tabela("mood_entries").some((x: any) => x.op === "in")).toBe(false);
  });

  it("agrupa por data com média e distribuição", async () => {
    h.ler("mood_entries", {
      data: [
        entrada({ id: "a", entry_date: "2026-12-08", mood_score: 5, factors: ["team"] }),
        entrada({ id: "b", entry_date: "2026-12-08", mood_score: 4, factors: ["team", "growth"] }),
        entrada({ id: "c", entry_date: "2026-12-07", mood_score: 2, factors: [] }),
      ],
      error: null,
    });

    const r = await moodTrackerService.getTeamMoodStats();

    expect(r).toHaveLength(2);
    expect(r[0].date).toBe("2026-12-07");
    expect(r[1]).toMatchObject({ date: "2026-12-08", average_mood: 4.5, total_entries: 2 });
    expect(r[1].distribution).toEqual({ 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 });
  });

  it("ordena os fatores mais comuns primeiro e limita a 5", async () => {
    h.ler("mood_entries", {
      data: [
        entrada({ id: "a", factors: ["team", "growth", "tools", "health", "personal", "management", "team"] }),
        entrada({ id: "b", factors: ["team"] }),
      ],
      error: null,
    });

    const r = await moodTrackerService.getTeamMoodStats();

    expect(r[0].common_factors).toHaveLength(5);
    expect(r[0].common_factors[0]).toEqual({ factor: "team", count: 3 });
  });

  it("média é arredondada a uma casa", async () => {
    h.ler("mood_entries", {
      data: [entrada({ id: "a", mood_score: 4 }), entrada({ id: "b", mood_score: 4 }), entrada({ id: "c", mood_score: 5 })],
      error: null,
    });

    const r = await moodTrackerService.getTeamMoodStats();

    expect(r[0].average_mood).toBe(4.3);
  });

  it("sem registros devolve []", async () => {
    h.ler("mood_entries", { data: null, error: null });

    await expect(moodTrackerService.getTeamMoodStats()).resolves.toEqual([]);
  });

  it("erro propaga", async () => {
    h.ler("mood_entries", { data: null, error: { message: "x" } });

    await expect(moodTrackerService.getTeamMoodStats()).rejects.toEqual({ message: "x" });
  });
});

describe("moodTrackerService.getAverageMood", () => {
  it("pondera a média diária pelo número de respostas", async () => {
    h.ler("mood_entries", {
      data: [
        entrada({ id: "a", entry_date: "2026-12-07", mood_score: 2 }),
        entrada({ id: "b", entry_date: "2026-12-08", mood_score: 5 }),
        entrada({ id: "c", entry_date: "2026-12-08", mood_score: 5 }),
        entrada({ id: "d", entry_date: "2026-12-08", mood_score: 5 }),
      ],
      error: null,
    });

    // (2*1 + 5*3) / 4 = 4.25 → 4.3
    await expect(moodTrackerService.getAverageMood()).resolves.toBe(4.3);
  });

  it("sem registros devolve 0", async () => {
    h.ler("mood_entries", { data: [], error: null });

    await expect(moodTrackerService.getAverageMood()).resolves.toBe(0);
  });
});

describe("moodTrackerService — helpers visuais", () => {
  it.each([
    [1, "😢"],
    [2, "😔"],
    [3, "😐"],
    [4, "🙂"],
    [5, "😄"],
  ])("humor %s usa %s", (nota, emoji) => {
    expect(moodTrackerService.getMoodEmoji(nota)).toBe(emoji);
  });

  it("humor fora da tabela usa o neutro", () => {
    expect(moodTrackerService.getMoodEmoji(0)).toBe("😐");
    expect(moodTrackerService.getMoodEmoji(99)).toBe("😐");
  });

  it("cor do humor segue a escala", () => {
    expect(moodTrackerService.getMoodColor(1)).toBe("#ef4444");
    expect(moodTrackerService.getMoodColor(5)).toBe("#10b981");
  });

  it("cor de humor inválido é a neutra", () => {
    expect(moodTrackerService.getMoodColor(0)).toBe("#eab308");
  });
});
