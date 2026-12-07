import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useRBAC } from "@/hooks/useRBAC";

const db = vi.hoisted(() => {
  const state: any = { roles: [] as any[], infos: [] as any[], perms: [] as any[] };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "insert", "update"]) {
      b[op] = () => b;
    }
    b.then = (ok: any, err: any) => {
      const res =
        tabela === "user_roles" ? { data: state.roles, error: null }
        : tabela === "roles" ? { data: state.infos, error: null }
        : { data: state.perms, error: null };
      return Promise.resolve(res).then(ok, err);
    };
    return b;
  };
  return { state, from: (t: string) => builder(t) };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

/** Cria as linhas de `roles` como no seed da migration 20251225230238. */
const papeis = (...chaves: string[]) => chaves.map((key, i) => ({
  id: `r${i}`, key, name: key, description: null,
  level: ({ super_admin: 100, admin: 80, hr_manager: 60, manager: 40, employee: 10 } as Record<string, number>)[key],
}));

const comPapeis = (...chaves: string[]) => {
  db.state.roles = chaves.map((role) => ({ id: `ur-${role}`, user_id: "u1", role, created_at: "2026-01-01" }));
  db.state.infos = papeis(...chaves);
  db.state.perms = [];
};

const montar = async () => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { result } = renderHook(() => useRBAC(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
    ),
  });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  return result.current;
};

beforeEach(() => {
  db.state.roles = [];
  db.state.infos = [];
  db.state.perms = [];
});

describe("hierarquia de papéis no RBAC", () => {
  it("admin satisfaz manager e employee", async () => {
    comPapeis("admin");
    const rbac = await montar();

    expect(rbac.hasRole("admin")).toBe(true);
    // Antes era igualdade literal: `requiredRole="manager"` barrava o admin.
    expect(rbac.hasRole("manager")).toBe(true);
    expect(rbac.hasRole("employee")).toBe(true);
  });

  it("manager NÃO satisfaz admin", async () => {
    comPapeis("manager");
    const rbac = await montar();

    expect(rbac.hasRole("manager")).toBe(true);
    expect(rbac.hasRole("admin")).toBe(false);
  });

  it("employee só satisfaz employee", async () => {
    comPapeis("employee");
    const rbac = await montar();

    expect(rbac.hasRole("employee")).toBe(true);
    expect(rbac.hasRole("manager")).toBe(false);
    expect(rbac.hasRole("admin")).toBe(false);
  });

  it("hr_manager (nível 60) satisfaz manager", async () => {
    comPapeis("hr_manager");
    const rbac = await montar();

    expect(rbac.hasRole("manager")).toBe(true);
    expect(rbac.hasRole("admin")).toBe(false);
  });

  it("super_admin satisfaz todos os papéis", async () => {
    comPapeis("super_admin");
    const rbac = await montar();

    expect(rbac.hasRole("admin")).toBe(true);
    expect(rbac.hasRole("manager")).toBe(true);
    expect(rbac.hasRole("employee")).toBe(true);
  });

  it("canAccess com requiredRole manager libera o admin", async () => {
    comPapeis("admin");
    const rbac = await montar();

    // Caso real: QuizAdmin.tsx:173 usa requiredRole="manager".
    expect(rbac.canAccess({ requiredRole: "manager" })).toBe(true);
    expect(rbac.canAccess({ requiredRole: "employee" })).toBe(true);
  });

  it("hasAllRoles usa a hierarquia", async () => {
    comPapeis("admin");
    const rbac = await montar();

    expect(rbac.hasAllRoles(["admin", "manager"])).toBe(true);
    expect(rbac.hasAnyRole(["manager", "employee"])).toBe(true);
  });

  it("sem papel nenhum nada é liberado", async () => {
    const rbac = await montar();

    expect(rbac.hasRole("employee")).toBe(false);
    expect(rbac.canAccess({ requiredRole: "employee" })).toBe(false);
  });
});
