import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useRBAC } from "@/hooks/useRBAC";

// Etapa 131: papeis -> nivel -> permissoes eram tres idas ao banco em serie.
const banco = vi.hoisted(() => ({
  tabelas: [] as string[],
  liberarPapeis: (() => {}) as () => void,
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/integrations/supabase/client", () => {
  const perm = (key: string) => ({ permissions: { id: key, key, name: key, module: "m", category: null } });
  const catalogo = [
    { id: "r1", key: "manager", name: "Gestor", description: null, level: 40, role_permissions: [perm("team.view")] },
    { id: "r2", key: "admin", name: "Admin", description: null, level: 80, role_permissions: [perm("admin.full")] },
  ];
  const papeisDoUsuario = new Promise((resolver) => {
    banco.liberarPapeis = () => resolver({ data: [{ user_id: "u1", role: "manager" }], error: null });
  });
  const consulta = (tabela: string) => {
    banco.tabelas.push(tabela);
    const b: Record<string, unknown> = {};
    for (const op of ["select", "eq", "in"]) b[op] = () => b;
    b.then = (ok: (v: unknown) => unknown) =>
      (tabela === "user_roles" ? papeisDoUsuario : Promise.resolve({ data: catalogo, error: null })).then(ok);
    return b;
  };
  return { supabase: { from: consulta } };
});

describe("etapa 131: RBAC sem cascata", () => {
  it("pede o catalogo junto com os papeis e filtra pelos papeis do usuario", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => useRBAC(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });

    // Com `user_roles` ainda pendente, o catalogo ja saiu.
    await waitFor(() => expect(banco.tabelas).toEqual(["user_roles", "roles"]));
    expect(result.current.isLoading).toBe(true);

    banco.liberarPapeis();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.highestLevel).toBe(40);
    expect(result.current.permissions).toEqual(["team.view"]);
    expect(result.current.hasPermission("admin.full")).toBe(false);
    expect(result.current.isAdmin).toBe(false);
    expect(banco.tabelas).toHaveLength(2);
  });
});
