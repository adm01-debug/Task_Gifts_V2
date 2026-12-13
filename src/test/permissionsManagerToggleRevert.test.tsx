import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { PermissionsManager } from "@/components/admin/PermissionsManager";

/**
 * Regressao: handleTogglePermission disparava assignPermission/removePermission
 * sem aguardar a Promise nem tratar erro, entao o Switch "ligava" opticamente
 * mesmo quando o servidor (RLS) negava a gravacao, sem nenhum aviso ao admin.
 * Este teste simula uma falha na gravacao e confirma que o estado otimista e
 * desfeito (switch volta ao estado anterior).
 *
 * 2026-12-13: a gravacao passou a ser uma unica RPC atomica com o conjunto final
 * de permissoes (rbac_set_role_permissions), a mesma usada pelo RolePermissionsManager.
 */
const setRolePermissions = vi.fn();
const getRolePermissions = vi.fn().mockResolvedValue([]);

const toastError = vi.fn();

vi.mock("@/services/rbacService", () => ({
  rbacService: { setRolePermissions: (...args: unknown[]) => setRolePermissions(...args) },
}));

vi.mock("@/hooks/usePermissions", () => ({
  usePermissions: () => ({
    permissions: [
      { id: "perm-1", module: "financeiro", name: "Ver relatorios", description: "", key: "fin.view", is_system: false },
    ],
    roles: [
      { id: "role-1", name: "Gerente", description: "Gerente de equipe", is_system: false, level: 2 },
    ],
    isLoading: false,
    getRolePermissions,
  }),
}));

vi.mock("sonner", () => ({
  toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() },
}));

const montarEAlternar = async () => {
  render(<PermissionsManager />);

  fireEvent.click(screen.getByText("Gerente"));
  await waitFor(() => expect(getRolePermissions).toHaveBeenCalledWith("role-1"));

  const switchEl = await screen.findByRole("switch");
  expect(switchEl).toHaveAttribute("aria-checked", "false");

  fireEvent.click(switchEl);
  return switchEl;
};

describe("PermissionsManager - grava o conjunto final numa RPC atomica", () => {
  beforeEach(() => {
    setRolePermissions.mockReset();
    toastError.mockReset();
  });

  it("desfaz o toggle otimista quando a RPC rejeita e avisa o admin", async () => {
    setRolePermissions.mockRejectedValue(new Error("RLS negou"));
    const switchEl = await montarEAlternar();

    // Estado otimista: liga antes da resposta do servidor
    await waitFor(() => expect(switchEl).toHaveAttribute("aria-checked", "true"));

    // A RPC rejeitou: o switch deve voltar para desligado
    await waitFor(() => expect(switchEl).toHaveAttribute("aria-checked", "false"));
    expect(setRolePermissions).toHaveBeenCalledWith("role-1", ["perm-1"]);
    expect(toastError).toHaveBeenCalled();
  });

  it("salva o conjunto final numa unica chamada quando a RPC aceita", async () => {
    setRolePermissions.mockResolvedValue(undefined);
    const switchEl = await montarEAlternar();

    await waitFor(() => expect(setRolePermissions).toHaveBeenCalledTimes(1));
    expect(setRolePermissions).toHaveBeenCalledWith("role-1", ["perm-1"]);
    expect(switchEl).toHaveAttribute("aria-checked", "true");
  });
});
