import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { autoChallengesService, type AutoChallenge } from "@/services/autoChallengesService";

const db = vi.hoisted(() => {
  const state: any = { porTabela: new Map<string, any>(), calls: [] as any[] };
  /**
   * `definir(tabela, resposta)` vale em qualquer operação.
   * `definir(tabela, { select: r1, insert: r2 })` vale por operação terminal.
   */
  const resposta = (tabela: string, op: string) => {
    const mapa = state.porTabela.get(tabela);
    if (mapa && Object.prototype.hasOwnProperty.call(mapa, op)) return mapa[op];
    return mapa ?? { data: [], error: null };
  };
  const make = (tabela: string) => {
    const b: any = {};
    let terminal = "select";
    for (const op of ["select", "eq", "gte", "update", "insert"]) {
      b[op] = (...a: any[]) => {
        state.calls.push({ op, args: a, tabela });
        if (op === "insert" || op === "update") terminal = op;
        return b;
      };
    }
    b.single = () => {
      state.calls.push({ op: "single", args: [], tabela });
      return Promise.resolve(resposta(tabela, terminal));
    };
    b.then = (ok: any, err: any) => Promise.resolve(resposta(tabela, terminal)).then(ok, err);
    return b;
  };
  return { state, from: (t: string) => make(t), definir: (t: string, r: any) => state.porTabela.set(t, r) };
});

const espiao = vi.hoisted(() => ({ apiError: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: espiao.apiError } }));

const chamadas = (op: string) => db.state.calls.filter((c: any) => c.op === op).map((c: any) => c.args);

const modelo = (over: Partial<AutoChallenge> = {}): AutoChallenge => ({
  id: "c1",
  type: "feedback",
  title: "T",
  description: "d",
  icon: "i",
  target: 3,
  current: 0,
  xp_reward: 50,
  coin_reward: 25,
  expires_at: "2026-12-31T00:00:00Z",
  difficulty: "easy",
  is_active: true,
  ...over,
});

beforeEach(() => {
  db.state.porTabela.clear();
  db.state.calls.length = 0;
  espiao.apiError.mockClear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-09T15:00:00Z")); // quarta-feira
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("autoChallengesService.generateWeeklyChallenges", () => {
  it("gera uma escolha de cada dificuldade disponível", () => {
    const r = autoChallengesService.selectChallengesForUser([
      modelo({ title: "fácil", difficulty: "easy" }),
      modelo({ title: "média", difficulty: "medium" }),
      modelo({ title: "difícil", difficulty: "hard" }),
    ] as any);

    expect(r.map((t) => t.title)).toEqual(["fácil", "média", "difícil"]);
  });

  it("sem desafios difíceis gera só easy + medium", () => {
    const r = autoChallengesService.selectChallengesForUser([
      modelo({ title: "fácil", difficulty: "easy" }),
      modelo({ title: "média", difficulty: "medium" }),
    ] as any);

    expect(r).toHaveLength(2);
  });

  it("lista vazia não quebra", () => {
    expect(autoChallengesService.selectChallengesForUser([])).toEqual([]);
  });

  it("escolhe aleatoriamente dentro da dificuldade", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const r = autoChallengesService.selectChallengesForUser([
      modelo({ title: "e1", difficulty: "easy" }),
      modelo({ title: "e2", difficulty: "easy" }),
    ] as any);

    expect(r[0].title).toBe("e2");
  });

  it("expira no fim da semana às 23:59:59.999", async () => {
    const [c] = await autoChallengesService.generateWeeklyChallenges("u1");

    const d = new Date(c.expires_at);
    expect(d.getDay()).toBe(0); // domingo
    expect(d.getHours()).toBe(23);
    expect(d.getMinutes()).toBe(59);
    expect(d.getSeconds()).toBe(59);
    expect(d.getMilliseconds()).toBe(999);
  });

  it("todo desafio nasce zerado, ativo e com id do usuário", async () => {
    const lista = await autoChallengesService.generateWeeklyChallenges("u1");

    expect(lista.length).toBeGreaterThan(0);
    for (const c of lista) {
      expect(c.current).toBe(0);
      expect(c.is_active).toBe(true);
      expect(c.id).toContain("challenge-u1-");
    }
  });
});

describe("autoChallengesService.getCurrentChallenges", () => {
  it("devolve os desafios ativos e vigentes do banco", async () => {
    db.definir("user_challenges", { data: [modelo({ id: "bd1" })], error: null });

    const r = await autoChallengesService.getCurrentChallenges("u1");

    expect(r).toEqual([modelo({ id: "bd1" })]);
    expect(chamadas("eq")).toEqual([
      ["user_id", "u1"],
      ["is_active", true],
    ]);
    expect(chamadas("gte")).toEqual([["expires_at", "2026-12-09T15:00:00.000Z"]]);
  });

  it("erro de leitura registra no log e devolve vazio", async () => {
    db.definir("user_challenges", { data: null, error: { message: "x" } });

    await expect(autoChallengesService.getCurrentChallenges("u1")).resolves.toEqual([]);
    expect(espiao.apiError).toHaveBeenCalledWith("Error fetching challenges", { message: "x" }, "autoChallengesService");
  });

  it("sem desafios ativos: desativa os antigos e insere novos", async () => {
    db.definir("user_challenges", { data: [], error: null });

    await autoChallengesService.getCurrentChallenges("u1");

    const updates = chamadas("update");
    expect(updates[0][0]).toEqual({ is_active: false });
    const inserts = chamadas("insert");
    expect(inserts[0][0].length).toBeGreaterThan(0);
    expect(inserts[0][0][0].user_id).toBe("u1");
    expect(inserts[0][0][0].id).toBeUndefined();
  });

  it("falha ao inserir devolve os desafios em memória", async () => {
    db.definir("user_challenges", {
      select: { data: [], error: null },
      insert: { data: null, error: { message: "boom" } },
    });

    const r = await autoChallengesService.getCurrentChallenges("u1");

    expect(r.length).toBeGreaterThan(0);
    expect(r[0].current).toBe(0);
    expect(r[0].is_active).toBe(true);
    expect(espiao.apiError).toHaveBeenCalledWith(
      "Error inserting new challenges",
      { message: "boom" },
      "autoChallengesService",
    );
  });
});

describe("autoChallengesService.updateChallengeProgress", () => {
  it("incrementa o progresso parcial sem concluir", async () => {
    db.state.porTabela.set("user_challenges", {
      data: [modelo({ current: 1, target: 3 })],
      error: null,
    });

    const r = await autoChallengesService.updateChallengeProgress("u1", "feedback");

    expect(r.completed).toBe(false);
    const payload = chamadas("update")[0]?.[0];
    expect(payload).toMatchObject({ current: 2, is_active: true, completed_at: null });
  });

  it("conclui e desativa quando atinge a meta", async () => {
    db.state.porTabela.set("user_challenges", {
      data: [modelo({ current: 2, target: 3 })],
      error: null,
    });

    const r = await autoChallengesService.updateChallengeProgress("u1", "feedback");

    expect(r.completed).toBe(true);
    const payload = chamadas("update")[0]?.[0];
    expect(payload.is_active).toBe(false);
    expect(typeof payload.completed_at).toBe("string");
  });

  it("não passa da meta mesmo com incremento grande", async () => {
    db.state.porTabela.set("user_challenges", {
      data: [modelo({ current: 2, target: 3 })],
      error: null,
    });

    await autoChallengesService.updateChallengeProgress("u1", "feedback", 10);

    expect(chamadas("update")[0][0].current).toBe(3);
  });

  it("incremento padrão é 1", async () => {
    db.state.porTabela.set("user_challenges", { data: [modelo({ current: 0, target: 3 })], error: null });

    await autoChallengesService.updateChallengeProgress("u1", "feedback");

    expect(chamadas("update")[0][0].current).toBe(1);
  });

  it("sem desafio ativo para o tipo devolve nulo", async () => {
    db.definir("user_challenges", { data: [], error: null });

    await expect(autoChallengesService.updateChallengeProgress("u1", "kudos")).resolves.toEqual({
      challenge: null,
      completed: false,
    });
  });

  it("ignora desafios já completos ao escolher qual atualizar", async () => {
    db.definir("user_challenges", { data: [modelo({ current: 3, target: 3 })], error: null });

    const r = await autoChallengesService.updateChallengeProgress("u1", "feedback");

    expect(r.challenge).toBeNull();
  });

  it("erro na atualização registra e devolve nulo", async () => {
    db.state.porTabela.set("user_challenges", {
      data: [modelo({ current: 0, target: 3 })],
      get error() {
        return chamadas("update").length > 0 ? { message: "x" } : null;
      },
    });

    const r = await autoChallengesService.updateChallengeProgress("u1", "feedback");

    expect(r).toEqual({ challenge: null, completed: false });
    expect(espiao.apiError).toHaveBeenCalledWith(
      "Error updating challenge progress",
      { message: "x" },
      "autoChallengesService",
    );
  });
});

describe("autoChallengesService.getChallengeStats", () => {
  it("conta concluídos, em andamento e XP possível/ganho", () => {
    const stats = autoChallengesService.getChallengeStats([
      modelo({ current: 3, target: 3, xp_reward: 50 }),
      modelo({ current: 0, target: 3, xp_reward: 100 }),
    ]);

    expect(stats).toEqual({
      total: 2,
      completed: 1,
      inProgress: 1,
      totalXpPossible: 150,
      earnedXp: 50,
    });
  });

  it("desafio inativo não conta como em andamento", () => {
    const stats = autoChallengesService.getChallengeStats([
      modelo({ current: 0, target: 3, is_active: false }),
    ]);

    expect(stats.inProgress).toBe(0);
  });

  it("lista vazia zera tudo", () => {
    expect(autoChallengesService.getChallengeStats([])).toEqual({
      total: 0,
      completed: 0,
      inProgress: 0,
      totalXpPossible: 0,
      earnedXp: 0,
    });
  });
});

describe("autoChallengesService.resetChallenges", () => {
  it("desativa todos os desafios do usuário", async () => {
    db.definir("user_challenges", { data: null, error: null });

    await autoChallengesService.resetChallenges("u1");

    expect(chamadas("update")).toEqual([[{ is_active: false }]]);
    expect(chamadas("eq")).toEqual([["user_id", "u1"]]);
  });
});
