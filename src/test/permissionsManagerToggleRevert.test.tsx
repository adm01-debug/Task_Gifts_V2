import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { PermissionsManager } from "@/components/admin/PermissionsManager";

/**
 * Regressao: handleTogglePermission disparava assignPermission/removePermission
 * sem aguardar a Promise nem tratar erro, entao o Switch "ligava" opticamente
 * mesmo quando o servidor (RLS) negava a gravacao, sem nenhum aviso ao admin.
 * Este teste simula uma falha na mutation e confirma que o estado otimista e
 * desfeito (switch volta ao estado anterior).
 */
const assignPermission = vi.fn().mockRejectedValue(new Error("RLS negou"));
const removePermission = vi.fn();
const getRolePermissions = vi.fn().mockResolvedValue([]);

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
    assignPermission,
    removePermission,
  }),
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

describe("PermissionsManager - reverte switch quando a mutation falha", () => {
  it("desfaz o toggle otimista se assignPermission rejeitar", async () => {
    render(<PermissionsManager />);

    fireEvent.click(screen.getByText("Gerente"));
    await waitFor(() => expect(getRolePermissions).toHaveBeenCalledWith("role-1"));

    const switchEl = await screen.findByRole("switch");
    expect(switchEl).toHaveAttribute("aria-checked", "false");

    fireEvent.click(switchEl);
    // Estado otimista: liga antes da resposta do servidor
    await waitFor(() => expect(switchEl).toHaveAttribute("aria-checked", "true"));

    // A mutation rejeitou: o switch deve voltar para desligado
    await waitFor(() => expect(switchEl).toHaveAttribute("aria-checked", "false"));
    expect(assignPermission).toHaveBeenCalledWith({ roleId: "role-1", permissionId: "perm-1" });
  });
});
