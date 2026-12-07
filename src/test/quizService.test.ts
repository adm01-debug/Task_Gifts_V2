import { beforeEach, describe, expect, it, vi } from "vitest";
import { quizService } from "@/services/quizService";

const h = vi.hoisted(() => {
  const state: any = {
    user: { id: "u1" } as any,
    filas: new Map<string, any[]>(),
    calls: [] as any[],
  };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "in", "order", "insert"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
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
vi.mock("@/lib/diaLocal", () => ({ diaLocal: () => "2026-12-08" }));

beforeEach(() => {
  h.state.user = { id: "u1" };
  h.state.filas.clear();
  h.state.calls.length = 0;
});

describe("quizService — salvar pontuação", () => {
  it("grava a jogada do dia sem sessão expirada", async () => {
    h.ler("quiz_scores", { data: { id: "s1", score: 90 }, error: null });

    const r = await quizService.saveScore({
      quiz_type: "daily", score: 90, correct_answers: 9, total_questions: 10,
    });

    expect(r?.score).toBe(90);
    expect(h.tabela("quiz_scores").find((c: any) => c.op === "insert").args[0]).toEqual({
      user_id: "u1", quiz_type: "daily", score: 90, correct_answers: 9,
      total_questions: 10, streak_bonus: 0, time_bonus: 0, played_at: "2026-12-08",
    });
  });

  it("mantém os bônus informados", async () => {
    h.ler("quiz_scores", { data: { id: "s1" }, error: null });

    await quizService.saveScore({
      quiz_type: "daily", score: 120, correct_answers: 10, total_questions: 10,
      streak_bonus: 20, time_bonus: 10,
    });

    const payload = h.tabela("quiz_scores").find((c: any) => c.op === "insert").args[0];
    expect(payload.streak_bonus).toBe(20);
    expect(payload.time_bonus).toBe(10);
  });

  it("sem usuário logado falha em vez de fingir sucesso", async () => {
    h.state.user = null;

    await expect(quizService.saveScore({
      quiz_type: "daily", score: 1, correct_answers: 1, total_questions: 1,
    })).rejects.toThrow("Sessão expirada. Entre novamente para salvar a pontuação.");
    expect(h.tabela("quiz_scores")).toHaveLength(0);
  });

  it("erro do banco propaga", async () => {
    h.ler("quiz_scores", { data: null, error: new Error("offline") });

    await expect(quizService.saveScore({
      quiz_type: "daily", score: 1, correct_answers: 1, total_questions: 1,
    })).rejects.toThrow("offline");
  });
});

describe("quizService — ranking do dia", () => {
  it("soma as jogadas, conta partidas e guarda a melhor", async () => {
    h.ler("quiz_scores", {
      data: [
        { user_id: "u1", score: 50 },
        { user_id: "u1", score: 80 },
        { user_id: "u2", score: 60 },
      ],
      error: null,
    });
    h.ler("profiles", {
      data: [
        { id: "u1", display_name: "Ana", avatar_url: "http://a.png" },
        { id: "u2", display_name: "Beto", avatar_url: null },
      ],
      error: null,
    });

    const r = await quizService.getDailyRanking();

    expect(r[0]).toMatchObject({ user_id: "u1", total_score: 130, games_played: 2, best_score: 80, rank: 1 });
    expect(r[1]).toMatchObject({ user_id: "u2", total_score: 60, games_played: 1, best_score: 60, rank: 2 });
  });

  it("filtra pela data pedida ou pelo dia local", async () => {
    h.ler("quiz_scores", { data: [], error: null });
    await quizService.getDailyRanking("2026-01-01");
    expect(h.tabela("quiz_scores").find((c: any) => c.op === "eq").args).toEqual(["played_at", "2026-01-01"]);

    h.state.calls.length = 0;
    h.ler("quiz_scores", { data: [], error: null });
    await quizService.getDailyRanking();
    expect(h.tabela("quiz_scores").find((c: any) => c.op === "eq").args).toEqual(["played_at", "2026-12-08"]);
  });

  it("perfil ausente aparece como Usuário", async () => {
    h.ler("quiz_scores", { data: [{ user_id: "u9", score: 10 }], error: null });
    h.ler("profiles", { data: [], error: null });

    const r = await quizService.getDailyRanking();

    expect(r[0].display_name).toBe("Usuário");
    expect(r[0].avatar_url).toBeNull();
  });

  it("perfil sem nome exibível cai em Usuário", async () => {
    h.ler("quiz_scores", { data: [{ user_id: "u1", score: 10 }], error: null });
    h.ler("profiles", { data: [{ id: "u1", display_name: null, avatar_url: null }], error: null });

    const r = await quizService.getDailyRanking();

    expect(r[0].display_name).toBe("Usuário");
  });

  it("sem jogadas devolve [] e não consulta perfis", async () => {
    h.ler("quiz_scores", { data: [], error: null });

    await expect(quizService.getDailyRanking()).resolves.toEqual([]);
    expect(h.tabela("profiles")).toHaveLength(0);
  });

  it("erro de leitura degrada para []", async () => {
    h.ler("quiz_scores", { data: null, error: new Error("rls") });

    await expect(quizService.getDailyRanking()).resolves.toEqual([]);
  });

  it("empate no total mantém a ordem de chegada", async () => {
    h.ler("quiz_scores", {
      data: [
        { user_id: "u1", score: 40 },
        { user_id: "u2", score: 40 },
      ],
      error: null,
    });
    h.ler("profiles", { data: [], error: null });

    const r = await quizService.getDailyRanking();

    expect(r.map((e) => e.user_id)).toEqual(["u1", "u2"]);
    expect(r.map((e) => e.rank)).toEqual([1, 2]);
  });
});

describe("quizService — jogadas do dia do usuário", () => {
  it("filtra por usuário e dia, das mais recentes", async () => {
    h.ler("quiz_scores", { data: [{ id: "s1" }], error: null });

    const r = await quizService.getUserTodayScores();

    expect(r).toHaveLength(1);
    const c = h.tabela("quiz_scores");
    expect(c.filter((x: any) => x.op === "eq").map((x: any) => x.args)).toEqual([
      ["user_id", "u1"],
      ["played_at", "2026-12-08"],
    ]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: false }]);
  });

  it("sem sessão devolve [] e não consulta", async () => {
    h.state.user = null;

    await expect(quizService.getUserTodayScores()).resolves.toEqual([]);
    expect(h.tabela("quiz_scores")).toHaveLength(0);
  });

  it("erro de leitura degrada para []", async () => {
    h.ler("quiz_scores", { data: null, error: new Error("boom") });

    await expect(quizService.getUserTodayScores()).resolves.toEqual([]);
  });
});
