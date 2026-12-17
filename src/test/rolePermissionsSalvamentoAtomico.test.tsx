import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RolePermissionsManager } from "@/components/admin/RolePermissionsManager";

/**
 * Regressao (#740): o salvamento em lote disparava um add/remove por par de
 * permissao via Promise.all. Se uma chamada falhasse no meio, o papel ficava
 * com parte das permissoes (ou nenhuma) e o operador nao sabia. Agora e uma
 * unica chamada atomica com o conjunto final.
 */
const setRolePermissions = vi.fn();
const erroToast = vi.fn();
const sucessoToast = vi.fn();

const papel = {
  id: "r1",
  key: "admin",
  name: "Administrador",
  description: "Acesso total",
  level: 100,
  color: "#6366f1",
  is_system: true,
};

const permissao = {
  id: "p1",
  key: "users.view",
  name: "Ver usuarios",
  module: "users",
  description: "Listar usuarios",
  category: "view",
};

vi.mock("@/services/rbacService", () => ({
  rbacService: { setRolePermissions: (...args: unknown[]) => setRolePermissions(...args) },
}));

vi.mock("@/hooks/usePermissions", () => ({
  usePermissions: () => ({
    permissions: [permissao],
    roles: [papel],
    isLoading: false,
    getRolePermissions: async () => [],
  }),
}));

vi.mock("@/components/admin/permissions/PermissionModuleAccordion", () => ({
  PermissionModuleAccordion: ({ onTogglePermission }: { onTogglePermission: (id: string, on: boolean) => void }) => (
    <button type="button" onClick={() => onTogglePermission("p1", true)}>
      alternar-permissao
    </button>
  ),
}));

vi.mock("sonner", () => ({
  toast: { success: (...a: unknown[]) => sucessoToast(...a), error: (...a: unknown[]) => erroToast(...a) },
}));

const montar = () => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <RolePermissionsManager />
    </QueryClientProvider>
  );
};

const prepararAlteracao = async () => {
  const usuario = userEvent.setup();
  montar();
  await usuario.click(screen.getByText("Administrador"));
  await usuario.click(await screen.findByText("alternar-permissao"));
  await usuario.click(screen.getByText("Salvar Alterações"));
  return usuario;
};

describe("RolePermissionsManager - salvamento atomico", () => {
  beforeEach(() => {
    setRolePermissions.mockReset();
    erroToast.mockReset();
    sucessoToast.mockReset();
  });

  it("salva o conjunto final numa unica chamada", async () => {
    setRolePermissions.mockResolvedValue(undefined);
    await prepararAlteracao();

    await waitFor(() => expect(setRolePermissions).toHaveBeenCalledTimes(1));
    expect(setRolePermissions).toHaveBeenCalledWith("r1", ["p1"]);
    expect(sucessoToast).toHaveBeenCalled();
  });

  it("avisa que nada foi alterado quando a RPC falha e mantem as alteracoes na tela", async () => {
    setRolePermissions.mockRejectedValue(new Error("RLS negou"));
    await prepararAlteracao();

    await waitFor(() => expect(erroToast).toHaveBeenCalled());
    expect(sucessoToast).not.toHaveBeenCalled();
    expect(screen.getByText("Salvar Alterações")).toBeTruthy();
  });
});