import { beforeEach, describe, expect, it, vi } from "vitest";
import { activityReactionsService, AVAILABLE_REACTIONS } from "@/services/activityReactionsService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], logs: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "in", "eq", "delete", "insert"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    log: (...a: any[]) => state.logs.push(a),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from } }));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: (...a: any[]) => h.log(...a), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.logs.length = 0;
});

describe("activityReactionsService — agregação", () => {
  it("toda atividade pedida aparece no resultado, mesmo sem reações", async () => {
    h.ler("activity_reactions", { data: [], error: null });

    const r = await activityReactionsService.getReactionsByActivityIds(["a1", "a2"]);

    expect(Object.keys(r).sort()).toEqual(["a1", "a2"]);
    expect(r.a1).toEqual([]);
  });

  it("consulta só as atividades pedidas", async () => {
    h.ler("activity_reactions", { data: null, error: null });

    await activityReactionsService.getReactionsByActivityIds(["a1", "a2"]);

    expect(h.tabela("activity_reactions").find((c: any) => c.op === "in").args).toEqual(["activity_id", ["a1", "a2"]]);
  });

  it("conta por emoji e marca o que o usuário atual reagiu", async () => {
    h.ler("activity_reactions", {
      data: [
        { activity_id: "a1", user_id: "u1", emoji: "🔥" },
        { activity_id: "a1", user_id: "u2", emoji: "🔥" },
        { activity_id: "a1", user_id: "u3", emoji: "❤️" },
      ],
      error: null,
    });

    const r = await activityReactionsService.getReactionsByActivityIds(["a1"], "u1");

    expect(r.a1.find((x) => x.emoji === "🔥")).toEqual({ emoji: "🔥", count: 2, userReacted: true });
    expect(r.a1.find((x) => x.emoji === "❤️")).toEqual({ emoji: "❤️", count: 1, userReacted: false });
  });

  it("sem usuário atual nenhuma reação é marcada como própria", async () => {
    h.ler("activity_reactions", { data: [{ activity_id: "a1", user_id: "u1", emoji: "🔥" }], error: null });

    const r = await activityReactionsService.getReactionsByActivityIds(["a1"]);

    expect(r.a1[0].userReacted).toBe(false);
  });

  it("não mistura atividades diferentes", async () => {
    h.ler("activity_reactions", {
      data: [
        { activity_id: "a1", user_id: "u1", emoji: "🔥" },
        { activity_id: "a2", user_id: "u1", emoji: "🔥" },
        { activity_id: "a2", user_id: "u2", emoji: "🔥" },
      ],
      error: null,
    });

    const r = await activityReactionsService.getReactionsByActivityIds(["a1", "a2"]);

    expect(r.a1[0].count).toBe(1);
    expect(r.a2[0].count).toBe(2);
  });

  it("falha de leitura devolve {} e registra o log", async () => {
    h.ler("activity_reactions", { data: null, error: new Error("rls") });

    await expect(activityReactionsService.getReactionsByActivityIds(["a1"])).resolves.toEqual({});
    expect(h.state.logs[0][0]).toBe("getReactionsByActivityIds");
  });
});

describe("activityReactionsService — alternar reação", () => {
  it("sem reação existente insere e devolve true", async () => {
    h.ler("activity_reactions",
      { data: null, error: null },
      { data: null, error: null },
    );

    const r = await activityReactionsService.toggleReaction("a1", "u1", "🔥");

    expect(r).toBe(true);
    expect(h.tabela("activity_reactions").find((c: any) => c.op === "insert").args[0])
      .toEqual({ activity_id: "a1", user_id: "u1", emoji: "🔥" });
    expect(h.tabela("activity_reactions").some((c: any) => c.op === "delete")).toBe(false);
  });

  it("com reação existente remove pelo id e devolve false", async () => {
    h.ler("activity_reactions",
      { data: { id: "r1" }, error: null },
      { data: null, error: null },
    );

    const r = await activityReactionsService.toggleReaction("a1", "u1", "🔥");

    expect(r).toBe(false);
    expect(h.tabela("activity_reactions").some((c: any) => c.op === "delete")).toBe(true);
    expect(h.tabela("activity_reactions").filter((c: any) => c.op === "eq").map((c: any) => c.args))
      .toContainEqual(["id", "r1"]);
    expect(h.tabela("activity_reactions").some((c: any) => c.op === "insert")).toBe(false);
  });

  it("busca a reação pela tripla atividade/usuário/emoji", async () => {
    h.ler("activity_reactions",
      { data: null, error: null },
      { data: null, error: null },
    );

    await activityReactionsService.toggleReaction("a1", "u1", "🔥");

    const eqs = h.tabela("activity_reactions").filter((c: any) => c.op === "eq").map((c: any) => c.args);
    expect(eqs).toEqual([["activity_id", "a1"], ["user_id", "u1"], ["emoji", "🔥"]]);
  });

  it("erro ao inserir propaga e registra o log", async () => {
    h.ler("activity_reactions",
      { data: null, error: null },
      { data: null, error: new Error("duplicado") },
    );

    await expect(activityReactionsService.toggleReaction("a1", "u1", "🔥")).rejects.toThrow("duplicado");
    expect(h.state.logs[0][0]).toBe("toggleReaction");
  });

  it("erro ao remover propaga e registra o log", async () => {
    h.ler("activity_reactions",
      { data: { id: "r1" }, error: null },
      { data: null, error: new Error("sem permissão") },
    );

    await expect(activityReactionsService.toggleReaction("a1", "u1", "🔥")).rejects.toThrow("sem permissão");
    expect(h.state.logs[0][0]).toBe("toggleReaction");
  });

  it("as reações disponíveis não têm duplicatas", () => {
    expect(AVAILABLE_REACTIONS).toHaveLength(6);
    expect(new Set(AVAILABLE_REACTIONS).size).toBe(6);
  });
});
