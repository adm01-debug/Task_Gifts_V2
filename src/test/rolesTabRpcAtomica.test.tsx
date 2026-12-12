import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RolesTab } from "@/components/rbac/RolesTab";

/**
 * Regressao: cada switch de permissao fazia INSERT/DELETE direto em
 * `role_permissions`, defendido so pela policy, enquanto a RPC atomica
 * `rbac_set_role_permissions` (DELETE+INSERT numa transacao, com checagem de
 * admin no servidor) ficava sem chamador. Agora cada toggle envia a lista
 * final de permissoes do papel.
 */
const setRolePermissions = vi.fn();
const assignPermissionToRole = vi.fn();
const removePermissionFromRole = vi.fn();

vi.mock("@/services/rbacService", () => ({
  rbacService: {
    setRolePermissions: (...a: unknown[]) => setRolePermissions(...a),
    assignPermissionToRole: (...a: unknown[]) => assignPermissionToRole(...a),
    removePermissionFromRole: (...a: unknown[]) => removePermissionFromRole(...a),
    getRoles: async () => [
      { id: "r-gerente", name: "Gerente", description: "Gestao", level: 2, key: "manager", is_system: false },
    ],
    getRolePermissions: async () => [
      { id: "p-ver", name: "Ver painel", key: "painel.ver", module: "painel" },
    ],
    getPermissions: async () => [
      { id: "p-ver", name: "Ver painel", key: "painel.ver", module: "painel" },
      { id: "p-editar", name: "Editar painel", key: "painel.editar", module: "painel" },
    ],
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const montar = () => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <RolesTab searchTerm="" />
    </QueryClientProvider>,
  );
};

const abrirPermissoes = async () => {
  const usuario = userEvent.setup();
  montar();
  await usuario.click(await screen.findByRole("button", { name: /Permissões/i }));
  await screen.findByText("Editar painel");
  return usuario;
};

const switchDaPermissao = (nome: string) => {
  const linha = screen.getByText(nome).closest("div.flex")!;
  return within(linha as HTMLElement).getByRole("switch");
};

describe("RolesTab — permissoes do papel pela RPC atomica", () => {
  beforeEach(() => {
    setRolePermissions.mockReset().mockResolvedValue(undefined);
    assignPermissionToRole.mockReset();
    removePermissionFromRole.mockReset();
  });

  it("ligar uma permissao envia a lista final com ela", async () => {
    const usuario = await abrirPermissoes();
    await usuario.click(switchDaPermissao("Editar painel"));

    await waitFor(() => expect(setRolePermissions).toHaveBeenCalledWith("r-gerente", ["p-ver", "p-editar"]));
  });

  it("desligar uma permissao envia a lista final sem ela", async () => {
    const usuario = await abrirPermissoes();
    await usuario.click(switchDaPermissao("Ver painel"));

    await waitFor(() => expect(setRolePermissions).toHaveBeenCalledWith("r-gerente", []));
  });

  it("nunca escreve direto em role_permissions", async () => {
    const usuario = await abrirPermissoes();
    await usuario.click(switchDaPermissao("Editar painel"));

    await waitFor(() => expect(setRolePermissions).toHaveBeenCalled());
    expect(assignPermissionToRole).not.toHaveBeenCalled();
    expect(removePermissionFromRole).not.toHaveBeenCalled();
  });
});
