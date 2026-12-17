import { beforeEach, describe, expect, it, vi } from "vitest";
import { activityCommentsService } from "@/services/activityCommentsService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], logs: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "in", "eq", "order", "insert", "delete"]) {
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

describe("activityCommentsService — listagem", () => {
  it("ordena do mais antigo e anexa o autor", async () => {
    h.ler("activity_comments", {
      data: [
        { id: "c1", activity_id: "a1", user_id: "u1", content: "oi", created_at: "t1", updated_at: "t1" },
      ],
      error: null,
    });
    h.ler("profiles", { data: [{ id: "u1", display_name: "Ana", avatar_url: "http://a.png" }], error: null });

    const r = await activityCommentsService.getCommentsByActivityId("a1");

    expect(r[0].user).toEqual({ display_name: "Ana", avatar_url: "http://a.png" });
    const c = h.tabela("activity_comments");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["activity_id", "a1"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: true }]);
  });

  it("busca os perfis sem repetir ids", async () => {
    h.ler("activity_comments", {
      data: [
        { id: "c1", activity_id: "a1", user_id: "u1", content: "a" },
        { id: "c2", activity_id: "a1", user_id: "u1", content: "b" },
        { id: "c3", activity_id: "a1", user_id: "u2", content: "c" },
      ],
      error: null,
    });
    h.ler("profiles", { data: [], error: null });

    await activityCommentsService.getCommentsByActivityId("a1");

    expect(h.tabela("profiles").find((c: any) => c.op === "in").args).toEqual(["id", ["u1", "u2"]]);
  });

  it("sem perfil encontrado apenas deixa o autor vazio", async () => {
    h.ler("activity_comments", { data: [{ id: "c1", user_id: "u9", content: "oi" }], error: null });
    h.ler("profiles", { data: null, error: null });

    const r = await activityCommentsService.getCommentsByActivityId("a1");

    expect(r[0].user).toBeUndefined();
    expect(r[0].content).toBe("oi");
  });

  it("sem comentários devolve [] e não consulta perfis", async () => {
    h.ler("activity_comments", { data: [], error: null });

    await expect(activityCommentsService.getCommentsByActivityId("a1")).resolves.toEqual([]);
    expect(h.tabela("profiles")).toHaveLength(0);
  });

  it("falha de leitura devolve [] e registra o log", async () => {
    h.ler("activity_comments", { data: null, error: new Error("rls") });

    await expect(activityCommentsService.getCommentsByActivityId("a1")).resolves.toEqual([]);
    expect(h.state.logs[0][0]).toBe("getCommentsByActivityId");
  });
});

describe("activityCommentsService — contagem", () => {
  it("zera as atividades sem comentário e conta as demais", async () => {
    h.ler("activity_comments", {
      data: [{ activity_id: "a1" }, { activity_id: "a1" }, { activity_id: "a2" }],
      error: null,
    });

    const r = await activityCommentsService.getCommentsCountByActivityIds(["a1", "a2", "a3"]);

    expect(r).toEqual({ a1: 2, a2: 1, a3: 0 });
  });

  it("devolve zeros quando não há comentários", async () => {
    h.ler("activity_comments", { data: null, error: null });

    const r = await activityCommentsService.getCommentsCountByActivityIds(["a1"]);

    expect(r).toEqual({ a1: 0 });
  });

  it("falha de leitura devolve {} e registra o log", async () => {
    h.ler("activity_comments", { data: null, error: new Error("boom") });

    await expect(activityCommentsService.getCommentsCountByActivityIds(["a1"])).resolves.toEqual({});
    expect(h.state.logs[0][0]).toBe("getCommentsCountByActivityIds");
  });
});

describe("activityCommentsService — escrita", () => {
  it("grava o conteúdo sem espaços nas pontas", async () => {
    h.ler("activity_comments", { data: { id: "c1", content: "oi" }, error: null });

    await activityCommentsService.addComment("a1", "u1", "   oi   ");

    expect(h.tabela("activity_comments").find((c: any) => c.op === "insert").args[0])
      .toEqual({ activity_id: "a1", user_id: "u1", content: "oi" });
  });

  it("falha sem linha devolvida", async () => {
    h.ler("activity_comments", { data: null, error: null });

    await expect(activityCommentsService.addComment("a1", "u1", "oi"))
      .rejects.toThrow("Não foi possível publicar o comentário.");
  });

  it("falha do banco é propagada", async () => {
    h.ler("activity_comments", { data: null, error: new Error("conteúdo inválido") });

    await expect(activityCommentsService.addComment("a1", "u1", "oi")).rejects.toThrow("conteúdo inválido");
    expect(h.state.logs[0][0]).toBe("addComment");
  });

  it("exclui pelo id e propaga erro", async () => {
    h.ler("activity_comments", { data: null, error: null });
    await expect(activityCommentsService.deleteComment("c1")).resolves.toBeUndefined();
    expect(h.tabela("activity_comments").find((c: any) => c.op === "eq").args).toEqual(["id", "c1"]);

    h.ler("activity_comments", { data: null, error: new Error("sem permissão") });
    await expect(activityCommentsService.deleteComment("c1")).rejects.toThrow("sem permissão");
    expect(h.state.logs[0][0]).toBe("deleteComment");
  });
});
