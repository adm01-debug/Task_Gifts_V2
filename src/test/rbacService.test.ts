import { beforeEach, describe, expect, it, vi } from "vitest";

type Res = { data: unknown; error: unknown };
const ok = (data: unknown): Res => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = { rows: new Map<string, unknown>(), rpc: new Map<string, unknown>() };
  const builder = (table: string) => {
    const b = {
      select: () => b,
      eq: () => b,
      in: () => b,
      order: () => b,
      limit: () => b,
      maybeSingle: async () => state.rows.get(table) ?? ok(null),
      single: async () => state.rows.get(table) ?? ok(null),
      then: (resolve: (v: any) => unknown) => Promise.resolve(state.rows.get(table) ?? ok([])).then(resolve),
    };
    return b;
  };
  return {
    state,
    set: (t: string, r: unknown) => state.rows.set(t, r),
    setRpc: (fn: string, r: unknown) => state.rpc.set(fn, r),
    reset: () => { state.rows.clear(); state.rpc.clear(); },
    from: vi.fn((t: string) => builder(t)),
    rpc: vi.fn(async (fn: string) => state.rpc.get(fn) ?? ok([])),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const { rbacService } = await import("@/services/rbacService");

describe("rbacService.getRolePermissionsMatrix", () => {
  beforeEach(() => db.reset());

  it("monta role x permissao com uma consulta so", async () => {
    db.set("role_permissions", ok([
      { role_id: "r1", permission_id: "p1" },
      { role_id: "r1", permission_id: "p2" },
      { role_id: "r2", permission_id: "p2" },
    ]));
    db.from.mockClear();

    const matrix = await rbacService.getRolePermissionsMatrix();

    expect(db.from.mock.calls.filter(([t]) => t === "role_permissions")).toHaveLength(1);
    expect([...matrix.r1].sort()).toEqual(["p1", "p2"]);
    expect([...matrix.r2]).toEqual(["p2"]);
    expect(matrix.r3).toBeUndefined();
  });
});

describe("rbacService.getUsersWithRoles", () => {
  beforeEach(() => db.reset());

  it("junta papéis e e-mail do diretório em cada perfil", async () => {
    db.set("profiles", ok([{ id: "u1", display_name: "Ana" }, { id: "u2", display_name: "Bia" }]));
    db.setRpc("admin_profile_directory", ok([{ id: "u1", email: "ana@promo.com" }]));
    db.set("user_roles", ok([
      { id: "r1", user_id: "u1", role: "admin", created_at: "2026-01-01" },
      { id: "r2", user_id: "u1", role: "manager", created_at: "2026-01-02" },
    ]));

    const lista = await rbacService.getUsersWithRoles();

    expect(lista[0]).toMatchObject({ id: "u1", email: "ana@promo.com" });
    expect(lista[0].user_roles.map((r) => r.role)).toEqual(["admin", "manager"]);
    expect(lista[1].user_roles).toEqual([]);
  });

  it("deixa o e-mail nulo para quem não está no diretório de gestão", async () => {
    db.set("profiles", ok([{ id: "u2", display_name: "Bia" }]));
    db.setRpc("admin_profile_directory", ok([]));
    db.set("user_roles", ok([]));

    const [linha] = await rbacService.getUsersWithRoles();

    expect(linha.email).toBeNull();
  });

  it("devolve lista vazia em vez de estourar quando o banco falha", async () => {
    db.set("profiles", { data: null, error: { message: "forbidden" } });
    await expect(rbacService.getUsersWithRoles()).resolves.toEqual([]);
  });

  it("não vaza quem não está na lista de perfis quando só há papéis", async () => {
    db.set("profiles", ok([]));
    db.set("user_roles", ok([{ id: "r9", user_id: "fantasma", role: "admin", created_at: "2026-01-01" }]));
    await expect(rbacService.getUsersWithRoles()).resolves.toEqual([]);
  });
});

describe("rbacService permissões", () => {
  beforeEach(() => db.reset());

  it("lista permissões e devolve vazio quando não há nenhuma", async () => {
    db.set("permissions", ok(null));
    await expect(rbacService.getPermissions()).resolves.toEqual([]);
  });

  it("filtra permissões por módulo", async () => {
    db.set("permissions", ok([{ id: "p1", module: "loja" }]));
    const lista = await rbacService.getPermissionsByModule("loja");
    expect(lista).toEqual([{ id: "p1", module: "loja" }]);
  });

  it("propaga a falha do filtro por módulo (diferente da listagem geral)", async () => {
    db.set("permissions", { data: null, error: { message: "boom" } });
    await expect(rbacService.getPermissionsByModule("loja")).rejects.toMatchObject({ message: "boom" });
  });
});