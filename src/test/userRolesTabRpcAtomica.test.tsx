import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { UserRolesTab } from "@/components/rbac/UserRolesTab";

/**
 * Regressao: a troca de papel gravava INSERT/DELETE direto em `user_roles`,
 * defendido so pela policy. A RPC `rbac_set_user_roles` — que checa admin no
 * servidor e aplica tudo numa transacao — ficava sem chamador. Agora cada
 * acao envia a lista final do usuario.
 */
const setUserRoles = vi.fn();
const assignRoleToUser = vi.fn();
const removeRoleFromUser = vi.fn();

vi.mock("@/services/rbacService", () => ({
  rbacService: {
    setUserRoles: (...a: unknown[]) => setUserRoles(...a),
    assignRoleToUser: (...a: unknown[]) => assignRoleToUser(...a),
    removeRoleFromUser: (...a: unknown[]) => removeRoleFromUser(...a),
    getUsersWithRoles: async () => [
      {
        id: "u-alvo",
        display_name: "Bia",
        email: "bia@promo.com",
        user_roles: [{ id: "ur1", role: "manager", created_at: "2026-01-01" }],
      },
      {
        id: "u-admin",
        display_name: "Ana",
        email: "ana@promo.com",
        user_roles: [{ id: "ur2", role: "admin", created_at: "2026-01-01" }],
      },
    ],
  },
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u-admin" } }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("@/components/UndoToast", () => ({ showUndoToast: vi.fn() }));

const montar = () => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <UserRolesTab searchTerm="" />
    </QueryClientProvider>
  );
};

describe("UserRolesTab — troca de papel pela RPC", () => {
  beforeEach(() => {
    setUserRoles.mockReset().mockResolvedValue(undefined);
    assignRoleToUser.mockReset();
    removeRoleFromUser.mockReset();
  });

  it("remover um cargo envia a lista final sem ele", async () => {
    const usuario = userEvent.setup();
    montar();
    await usuario.click(await screen.findByLabelText("Remover papel manager de Bia"));

    await waitFor(() => expect(setUserRoles).toHaveBeenCalledWith("u-alvo", []));
    expect(removeRoleFromUser).not.toHaveBeenCalled();
  });

  it("nunca escreve direto na tabela user_roles", async () => {
    const usuario = userEvent.setup();
    montar();
    await usuario.click(await screen.findByLabelText("Remover papel manager de Bia"));

    await waitFor(() => expect(setUserRoles).toHaveBeenCalled());
    expect(assignRoleToUser).not.toHaveBeenCalled();
    expect(removeRoleFromUser).not.toHaveBeenCalled();
  });
});