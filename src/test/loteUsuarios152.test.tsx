import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { UsersManager } from "@/components/admin/UsersManager";
import { resumirLote } from "@/hooks/useAdminUsers.utils";

const pessoas = Array.from({ length: 12 }, (_, i) => ({
  id: `u${i + 1}`,
  display_name: `Pessoa ${i + 1}`,
  email: `p${i + 1}@exemplo.com`,
}));

// Animações de entrada não interferem no comportamento testado.
vi.mock("framer-motion", async () => {
  const React = await import("react");
  const motion = new Proxy({}, {
    get: () => ({ children, ...rest }: { children?: React.ReactNode }) =>
      React.createElement("div", rest, children),
  });
  return { motion, AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</> };
});

vi.mock("@/hooks/useProfiles", () => ({ useProfiles: () => ({ data: pessoas, isLoading: false }) }));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/hooks/useHaptics", () => ({ triggerHaptic: vi.fn() }));
vi.mock("@/hooks/useFuseSearch", () => ({
  SEARCH_PRESETS: { loose: {} },
  useFuseSearch: (lista: unknown[]) => lista.map((item) => ({ item })),
}));

const mutacao = vi.hoisted(() => () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }));
const estado = vi.hoisted(() => ({ bulkRole: vi.fn() }));
vi.mock("@/hooks/useAdminUsers", () => ({
  useAllUserRoles: () => ({ data: [] }),
  useAllTeamMembers: () => ({ data: [] }),
  useAssignRole: mutacao,
  useRemoveRole: mutacao,
  useAssignDepartment: mutacao,
  useRemoveDepartmentMember: mutacao,
  useBulkAssignRole: () => ({ mutateAsync: estado.bulkRole, mutate: vi.fn(), isPending: false }),
  useBulkRemoveRole: mutacao,
  useBulkAssignDepartment: mutacao,
  useBulkRemoveFromDepartments: mutacao,
}));

describe("Seleção em lote de usuários (etapa 152)", () => {
  it("caixa do cabeçalho fica indeterminada e o atalho seleciona o filtro inteiro", async () => {
    render(<UsersManager />);
    fireEvent.click(screen.getByLabelText("Selecionar Pessoa 1"));

    await waitFor(() =>
      expect(screen.getByLabelText("Selecionar página").getAttribute("data-state")).toBe("indeterminate"),
    );

    fireEvent.click(screen.getByRole("button", { name: /selecionar os 12 que batem com o filtro/i }));
    await waitFor(() => expect(screen.getByText(/12 selecionados de no máximo 200/i)).toBeTruthy());
  });
});

describe("resumirLote + reenvio só dos falhos (etapa 153)", () => {
  it("falha parcial mantém só os ids que falharam selecionados", async () => {
    estado.bulkRole.mockResolvedValue({
      successful: 2,
      failed: 1,
      skipped: 0,
      total: 3,
      failedIds: [{ id: "u3", reason: "sem permissão" }],
    });
    render(<UsersManager />);
    fireEvent.click(screen.getByLabelText("Selecionar página"));

    fireEvent.click(screen.getByRole("button", { name: "Atribuir perfil de acesso" }));
    fireEvent.click(await screen.findByRole("button", { name: /^atribuir para \d+$/i }));

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("1 alteração(ões) falharam"));
    expect(screen.getByText(/Pessoa 3: sem permissão/)).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("só elas seguem selecionadas");
    expect(screen.getByLabelText("Selecionar Pessoa 3").getAttribute("aria-checked")).toBe("true");
    expect(screen.getByLabelText("Selecionar Pessoa 2").getAttribute("aria-checked")).toBe("false");
    expect(estado.bulkRole).toHaveBeenCalledWith({
      userIds: pessoas.slice(0, 10).map((p) => p.id),
      role: "employee",
    });
  });
});

describe("resumirLote (etapa 153)", () => {
  it("separa sucesso, ignorado e falha com motivo", () => {
    const resumo = resumirLote(["a", "b", "c", "d"], [
      { status: "fulfilled", value: { userId: "a" } },
      { status: "fulfilled", value: { userId: "b", skipped: true } },
      { status: "rejected", reason: new Error("RLS") },
      { status: "fulfilled", value: { userId: "d" } },
    ]);
    expect(resumo.successful).toBe(2);
    expect(resumo.skipped).toBe(1);
    expect(resumo.failed).toBe(1);
    expect(resumo.total).toBe(4);
    expect(resumo.failedIds).toEqual([{ id: "c", reason: "RLS" }]);
  });
});
