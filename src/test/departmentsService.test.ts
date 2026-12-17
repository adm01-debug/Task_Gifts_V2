import { beforeEach, describe, expect, it, vi } from "vitest";
import { departmentsService } from "@/services/departmentsService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "order", "insert", "update", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.maybeSingle = async () => proxima(t);
    b.single = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from } }));

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
});

describe("departmentsService — leitura", () => {
  it("lista em ordem alfabética", async () => {
    h.ler("departments", { data: [{ id: "d1", name: "Comercial" }], error: null });

    const r = await departmentsService.getAll();

    expect(r).toHaveLength(1);
    expect(h.tabela("departments").find((c: any) => c.op === "order").args).toEqual(["name", { ascending: true }]);
  });

  it("lista vazia devolve [] e erro propaga", async () => {
    h.ler("departments", { data: null, error: null });
    await expect(departmentsService.getAll()).resolves.toEqual([]);

    h.ler("departments", { data: null, error: new Error("rls") });
    await expect(departmentsService.getAll()).rejects.toThrow("rls");
  });

  it("busca pelo id", async () => {
    h.ler("departments", { data: { id: "d1" }, error: null });

    const r = await departmentsService.getById("d1");

    expect(r?.id).toBe("d1");
    expect(h.tabela("departments").find((c: any) => c.op === "eq").args).toEqual(["id", "d1"]);
  });

  it("getById devolve null quando não existe e propaga erro", async () => {
    h.ler("departments", { data: null, error: null });
    await expect(departmentsService.getById("d1")).resolves.toBeNull();

    h.ler("departments", { data: null, error: new Error("boom") });
    await expect(departmentsService.getById("d1")).rejects.toThrow("boom");
  });

  it("getWithMembers traz o time aninhado", async () => {
    h.ler("departments", { data: { id: "d1", team_members: [{ id: "m1" }] }, error: null });

    const r = await departmentsService.getWithMembers("d1");

    expect(r?.team_members).toHaveLength(1);
    expect(h.tabela("departments").find((c: any) => c.op === "select").args[0]).toBe("*, team_members(*)");
  });

  it("getWithMembers propaga erro", async () => {
    h.ler("departments", { data: null, error: new Error("boom") });
    await expect(departmentsService.getWithMembers("d1")).rejects.toThrow("boom");
  });
});

describe("departmentsService — escrita", () => {
  it("cria com os campos informados", async () => {
    h.ler("departments", { data: { id: "d1", name: "Novo" }, error: null });

    const r = await departmentsService.create({ name: "Novo" } as any);

    expect(r.id).toBe("d1");
    expect(h.tabela("departments").find((c: any) => c.op === "insert").args[0]).toEqual({ name: "Novo" });
  });

  it("create propaga erro de nome repetido", async () => {
    h.ler("departments", { data: null, error: new Error("nome duplicado") });
    await expect(departmentsService.create({ name: "X" } as any)).rejects.toThrow("nome duplicado");
  });

  it("atualiza pelo id", async () => {
    h.ler("departments", { data: { id: "d1", name: "B" }, error: null });

    await departmentsService.update("d1", { name: "B" });

    expect(h.tabela("departments").find((c: any) => c.op === "update").args[0]).toEqual({ name: "B" });
    expect(h.tabela("departments").find((c: any) => c.op === "eq").args).toEqual(["id", "d1"]);
  });

  it("update propaga erro", async () => {
    h.ler("departments", { data: null, error: new Error("boom") });
    await expect(departmentsService.update("d1", { name: "B" })).rejects.toThrow("boom");
  });

  it("exclui em um único DELETE (metas saem por cascade)", async () => {
    h.ler("departments", { data: null, error: null });

    await expect(departmentsService.delete("d1")).resolves.toBeUndefined();

    const c = h.tabela("departments");
    expect(c.filter((x: any) => x.op === "delete")).toHaveLength(1);
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["id", "d1"]);
    expect(h.tabela("department_goals")).toHaveLength(0);
  });

  it("delete propaga erro de FK", async () => {
    h.ler("departments", { data: null, error: new Error("violação de chave") });
    await expect(departmentsService.delete("d1")).rejects.toThrow("violação de chave");
  });
});

describe("departmentsService — time", () => {
  it("lista membros do departamento", async () => {
    h.ler("team_members", { data: [{ id: "m1" }], error: null });

    const r = await departmentsService.getTeamMembers("d1");

    expect(r).toHaveLength(1);
    expect(h.tabela("team_members").find((c: any) => c.op === "eq").args).toEqual(["department_id", "d1"]);
  });

  it("membros vazios devolvem [] e erro propaga", async () => {
    h.ler("team_members", { data: null, error: null });
    await expect(departmentsService.getTeamMembers("d1")).resolves.toEqual([]);

    h.ler("team_members", { data: null, error: new Error("rls") });
    await expect(departmentsService.getTeamMembers("d1")).rejects.toThrow("rls");
  });

  it("adiciona sem gestor por padrão", async () => {
    h.ler("team_members", { data: { id: "m1", is_manager: false }, error: null });

    await departmentsService.addTeamMember("d1", "u1");

    expect(h.tabela("team_members").find((c: any) => c.op === "insert").args[0])
      .toEqual({ department_id: "d1", user_id: "u1", is_manager: false });
  });

  it("adiciona como gestor quando pedido", async () => {
    h.ler("team_members", { data: { id: "m1", is_manager: true }, error: null });

    const r = await departmentsService.addTeamMember("d1", "u1", true);

    expect(r.is_manager).toBe(true);
  });

  it("addTeamMember propaga erro de duplicidade", async () => {
    h.ler("team_members", { data: null, error: new Error("já é membro") });
    await expect(departmentsService.addTeamMember("d1", "u1")).rejects.toThrow("já é membro");
  });

  it("remove membro pelo id", async () => {
    h.ler("team_members", { data: null, error: null });

    await expect(departmentsService.removeTeamMember("m1")).resolves.toBeUndefined();

    expect(h.tabela("team_members").find((c: any) => c.op === "eq").args).toEqual(["id", "m1"]);
  });

  it("removeTeamMember propaga erro", async () => {
    h.ler("team_members", { data: null, error: new Error("boom") });
    await expect(departmentsService.removeTeamMember("m1")).rejects.toThrow("boom");
  });

  it("altera só a marca de gestor", async () => {
    h.ler("team_members", { data: { id: "m1", is_manager: true }, error: null });

    await departmentsService.setManager("m1", true);

    expect(h.tabela("team_members").find((c: any) => c.op === "update").args[0]).toEqual({ is_manager: true });
  });

  it("setManager propaga erro", async () => {
    h.ler("team_members", { data: null, error: new Error("boom") });
    await expect(departmentsService.setManager("m1", false)).rejects.toThrow("boom");
  });
});
