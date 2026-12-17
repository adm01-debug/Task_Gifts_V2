import { beforeEach, describe, expect, it, vi } from "vitest";
import { permissionsService } from "@/services/permissionsService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], logs: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "in", "order", "insert", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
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
  logger: { error: (...a: any[]) => h.log(...a), apiError: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

const perm = (key: string, extra: any = {}) => ({ id: `p_${key}`, key, name: key, module: "core", category: "geral", is_system: false, ...extra });
const role = (key: string, extra: any = {}) => ({ id: `r_${key}`, key, name: key, level: 1, is_system: false, is_active: true, ...extra });

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.logs.length = 0;
});

describe("permissionsService — catálogo", () => {
  it("ordena permissões por módulo e nome", async () => {
    h.ler("permissions", { data: [perm("a")], error: null });

    const r = await permissionsService.getPermissions();

    expect(r).toHaveLength(1);
    expect(h.tabela("permissions").find((c: any) => c.op === "order").args).toEqual(["module, name"]);
  });

  it("filtra por módulo", async () => {
    h.ler("permissions", { data: [perm("a")], error: null });

    await permissionsService.getPermissionsByModule("rh");

    const c = h.tabela("permissions");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["module", "rh"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["name"]);
  });

  it("lista vazia devolve [] e erro propaga com log", async () => {
    h.ler("permissions", { data: null, error: null });
    await expect(permissionsService.getPermissions()).resolves.toEqual([]);

    h.ler("permissions", { data: null, error: new Error("rls") });
    await expect(permissionsService.getPermissions()).rejects.toThrow("rls");
    expect(h.state.logs[0][0]).toBe("Failed to fetch permissions");
  });

  it("papéis vêm do mais alto para o mais baixo", async () => {
    h.ler("roles", { data: [role("admin")], error: null });

    await permissionsService.getRoles();

    expect(h.tabela("roles").find((c: any) => c.op === "order").args).toEqual(["level", { ascending: false }]);
  });

  it("erro ao listar papéis propaga com log", async () => {
    h.ler("roles", { data: null, error: new Error("boom") });
    await expect(permissionsService.getRoles()).rejects.toThrow("boom");
    expect(h.state.logs[0][0]).toBe("Failed to fetch roles");
  });
});

describe("permissionsService — vínculo papel/permissão", () => {
  it("resolve as permissões do papel em duas consultas", async () => {
    h.ler("role_permissions", { data: [{ permission_id: "p_a" }, { permission_id: "p_b" }], error: null });
    h.ler("permissions", { data: [perm("a"), perm("b")], error: null });

    const r = await permissionsService.getRolePermissions("r1");

    expect(r.map((p) => p.key)).toEqual(["a", "b"]);
    expect(h.tabela("role_permissions").find((c: any) => c.op === "eq").args).toEqual(["role_id", "r1"]);
    expect(h.tabela("permissions").find((c: any) => c.op === "in").args).toEqual(["id", ["p_a", "p_b"]]);
  });

  it("papel sem permissão não consulta o catálogo", async () => {
    h.ler("role_permissions", { data: [], error: null });

    await expect(permissionsService.getRolePermissions("r1")).resolves.toEqual([]);
    expect(h.tabela("permissions")).toHaveLength(0);
  });

  it("erro ao ler o vínculo propaga com log", async () => {
    h.ler("role_permissions", { data: null, error: new Error("boom") });
    await expect(permissionsService.getRolePermissions("r1")).rejects.toThrow("boom");
    expect(h.state.logs[0][0]).toBe("Failed to fetch role permissions");
  });

  it("adiciona permissão ao papel", async () => {
    h.ler("role_permissions", { data: null, error: null });

    await expect(permissionsService.assignPermissionToRole("r1", "p_a")).resolves.toBeUndefined();

    expect(h.tabela("role_permissions").find((c: any) => c.op === "insert").args[0])
      .toEqual({ role_id: "r1", permission_id: "p_a" });
  });

  it("erro ao adicionar permissão propaga com log", async () => {
    h.ler("role_permissions", { data: null, error: new Error("duplicado") });
    await expect(permissionsService.assignPermissionToRole("r1", "p_a")).rejects.toThrow("duplicado");
    expect(h.state.logs[0][0]).toBe("Failed to assign permission");
  });

  it("remove permissão pelo par papel+permissão", async () => {
    h.ler("role_permissions", { data: null, error: null });

    await permissionsService.removePermissionFromRole("r1", "p_a");

    const eqs = h.tabela("role_permissions").filter((c: any) => c.op === "eq").map((c: any) => c.args);
    expect(eqs).toEqual([["role_id", "r1"], ["permission_id", "p_a"]]);
  });

  it("erro ao remover permissão propaga com log", async () => {
    h.ler("role_permissions", { data: null, error: new Error("boom") });
    await expect(permissionsService.removePermissionFromRole("r1", "p_a")).rejects.toThrow("boom");
    expect(h.state.logs[0][0]).toBe("Failed to remove permission");
  });
});

describe("permissionsService — papéis do usuário", () => {
  it("lista os papéis do usuário", async () => {
    h.ler("user_roles", { data: [{ id: "ur1", user_id: "u1", role: "admin" }], error: null });

    const r = await permissionsService.getUserRoles("u1");

    expect(r).toHaveLength(1);
    expect(h.tabela("user_roles").find((c: any) => c.op === "eq").args).toEqual(["user_id", "u1"]);
  });

  it("erro ao listar papéis do usuário propaga com log", async () => {
    h.ler("user_roles", { data: null, error: new Error("boom") });
    await expect(permissionsService.getUserRoles("u1")).rejects.toThrow("boom");
    expect(h.state.logs[0][0]).toBe("Failed to fetch user roles");
  });

  it("atribui papel", async () => {
    h.ler("user_roles", { data: null, error: null });

    await permissionsService.assignRoleToUser("u1", "manager");

    expect(h.tabela("user_roles").find((c: any) => c.op === "insert").args[0])
      .toEqual({ user_id: "u1", role: "manager" });
  });

  it("erro ao atribuir papel propaga com log", async () => {
    h.ler("user_roles", { data: null, error: new Error("duplicado") });
    await expect(permissionsService.assignRoleToUser("u1", "admin")).rejects.toThrow("duplicado");
    expect(h.state.logs[0][0]).toBe("Failed to assign role");
  });

  it("remove papel pelo par usuário+papel", async () => {
    h.ler("user_roles", { data: null, error: null });

    await permissionsService.removeRoleFromUser("u1", "admin");

    const eqs = h.tabela("user_roles").filter((c: any) => c.op === "eq").map((c: any) => c.args);
    expect(eqs).toEqual([["user_id", "u1"], ["role", "admin"]]);
  });

  it("erro ao remover papel propaga com log", async () => {
    h.ler("user_roles", { data: null, error: new Error("boom") });
    await expect(permissionsService.removeRoleFromUser("u1", "admin")).rejects.toThrow("boom");
    expect(h.state.logs[0][0]).toBe("Failed to remove role");
  });
});

describe("permissionsService — verificação efetiva", () => {
  it("usuário sem papel nunca tem permissão", async () => {
    h.ler("user_roles", { data: [], error: null });

    await expect(permissionsService.checkUserPermission("u1", "admin.full")).resolves.toBe(false);
    expect(h.tabela("roles")).toHaveLength(0);
    expect(h.tabela("permissions")).toHaveLength(0);
  });

  it("usuário sem papel não tem nenhuma permissão listada", async () => {
    h.ler("user_roles", { data: [], error: null });

    await expect(permissionsService.getUserPermissions("u1")).resolves.toEqual([]);
  });

  it("super_admin passa em qualquer permissão", async () => {
    h.ler("user_roles", { data: [{ role: "super_admin" }], error: null });
    h.ler("roles", { data: [role("super_admin")], error: null });

    await expect(permissionsService.checkUserPermission("u1", "qualquer.coisa")).resolves.toBe(true);
  });

  it("super_admin recebe o catálogo inteiro", async () => {
    h.ler("user_roles", { data: [{ role: "super_admin" }], error: null });
    h.ler("roles", { data: [role("super_admin")], error: null });
    h.ler("permissions", { data: [perm("a"), perm("b")], error: null });

    await expect(permissionsService.getUserPermissions("u1")).resolves.toEqual(["a", "b"]);
  });

  it("permissão exata concede acesso", async () => {
    h.ler("user_roles", { data: [{ role: "manager" }], error: null });
    h.ler("roles", { data: [role("manager")], error: null });
    h.ler("role_permissions", { data: [{ permission_id: "p_rh.ver" }], error: null });
    h.ler("permissions", { data: [perm("rh.ver")], error: null });

    await expect(permissionsService.checkUserPermission("u1", "rh.ver")).resolves.toBe(true);
  });

  it("admin.full concede qualquer permissão", async () => {
    h.ler("user_roles", { data: [{ role: "manager" }], error: null });
    h.ler("roles", { data: [role("manager")], error: null });
    h.ler("role_permissions", { data: [{ permission_id: "p_admin.full" }], error: null });
    h.ler("permissions", { data: [perm("admin.full")], error: null });

    await expect(permissionsService.checkUserPermission("u1", "financeiro.aprovar")).resolves.toBe(true);
  });

  it("permissão diferente não concede acesso", async () => {
    h.ler("user_roles", { data: [{ role: "employee" }], error: null });
    h.ler("roles", { data: [role("employee")], error: null });
    h.ler("role_permissions", { data: [{ permission_id: "p_rh.ver" }], error: null });
    h.ler("permissions", { data: [perm("rh.ver")], error: null });

    await expect(permissionsService.checkUserPermission("u1", "financeiro.aprovar")).resolves.toBe(false);
  });

  it("papel do usuário que não existe no catálogo é ignorado", async () => {
    h.ler("user_roles", { data: [{ role: "papel_fantasma" }], error: null });
    h.ler("roles", { data: [role("admin")], error: null });

    await expect(permissionsService.checkUserPermission("u1", "x")).resolves.toBe(false);
    expect(h.tabela("role_permissions")).toHaveLength(0);
  });

  it("getUserPermissions une as permissões de todos os papéis sem repetir", async () => {
    h.ler("user_roles", { data: [{ role: "manager" }, { role: "employee" }], error: null });
    h.ler("roles", { data: [role("manager"), role("employee")], error: null });
    h.ler("role_permissions", { data: [{ permission_id: "p_rh.ver" }], error: null });
    h.ler("role_permissions", { data: [{ permission_id: "p_rh.ver" }, { permission_id: "p_pulse.ver" }], error: null });
    h.ler("permissions", { data: [perm("rh.ver")], error: null });
    h.ler("permissions", { data: [perm("rh.ver"), perm("pulse.ver")], error: null });

    const r = await permissionsService.getUserPermissions("u1");

    expect(r.sort()).toEqual(["pulse.ver", "rh.ver"]);
  });

  it("super_admin interrompe a coleta e usa o catálogo completo", async () => {
    h.ler("user_roles", { data: [{ role: "super_admin" }, { role: "employee" }], error: null });
    h.ler("roles", { data: [role("super_admin"), role("employee")], error: null });
    h.ler("permissions", { data: [perm("a")], error: null });

    const r = await permissionsService.getUserPermissions("u1");

    expect(r).toEqual(["a"]);
    expect(h.tabela("role_permissions")).toHaveLength(0);
  });
});
