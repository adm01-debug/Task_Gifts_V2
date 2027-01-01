import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const removerVinculo = vi.hoisted(() => vi.fn());
const removerMembro = vi.hoisted(() => vi.fn(() => Promise.resolve()));

const departamentos = vi.hoisted(() => [{ id: "d1", name: "Comercial", description: null, color: null }]);

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useDepartments", () => ({
  useDepartments: () => ({ data: departamentos, isLoading: false }),
  useCreateDepartment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateDepartment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteDepartment: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/useDpEspelhoRetrato", () => ({
  useDpEspelhoRetrato: () => ({
    data: {
      origem: "departamento_pessoal",
      departamentos: 1,
      cargos: 0,
      cargos_ativos: 0,
      colaboradores: 0,
      colaboradores_ativos: 0,
      atualizado_em: "2026-12-04T10:00:00.000Z",
      ultima_execucao: null,
    },
    isLoading: false,
  }),
}));
vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: [{ id: "u2", display_name: "Ana Costa", email: "ana@exemplo.test" }] }),
}));
vi.mock("@/hooks/useAdminUsers", () => ({
  useAllTeamMembers: () => ({ data: [{ id: "m1", user_id: "u2", department_id: "d1", is_manager: true }] }),
  useAssignDepartment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveDepartmentMember: () => ({ mutateAsync: removerMembro, isPending: false }),
  useSetDepartmentManager: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/usePositions", () => ({
  usePositions: () => ({ data: [], isLoading: false }),
  useActivePositions: () => ({ data: [] }),
  useTaskTemplates: () => ({ data: [] }),
  useUserPositions: () => ({
    data: [{ id: "v1", position_id: "p1", profiles: { display_name: "Ana Costa" }, positions: { name: "Analista" } }],
  }),
  useCreatePosition: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdatePosition: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeletePosition: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateTaskTemplate: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateTaskTemplate: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteTaskTemplate: () => ({ mutate: vi.fn(), isPending: false }),
  useAssignUserPosition: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveUserPosition: () => ({ mutate: removerVinculo, isPending: false }),
  useTaskScores: () => ({ data: [] }),
  useCreateTaskScore: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCompleteTaskScore: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useApplyPenalty: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/components/positions/TaskTemplateFormDialog", () => ({ TaskTemplateFormDialog: () => null }));
vi.mock("@/components/positions/PositionFormDialog", () => ({ PositionFormDialog: () => null }));
vi.mock("@/components/admin/positions/AssignmentsTab", () => ({
  AssignmentsTab: ({ onRemove }: { onRemove: (id: string) => void }) => (
    <button onClick={() => onRemove("v1")}>Remover atribuição da lista</button>
  ),
}));

import { PositionsManager } from "@/components/admin/PositionsManager";
import { DepartmentsManager } from "@/components/admin/DepartmentsManager";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => vi.clearAllMocks());

describe("etapa 120: remoção de vínculo pede confirmação", () => {
  it("atribuição de cargo só sai depois de confirmar, dizendo quem e qual", async () => {
    render(<PositionsManager />, { wrapper });
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Vínculos/i }), { button: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Remover atribuição da lista" }));

    expect(removerVinculo).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent('Ana Costa deixa de ocupar o cargo "Analista".');

    fireEvent.click(screen.getByRole("button", { name: "Remover atribuição" }));
    expect(removerVinculo).toHaveBeenCalledWith("v1");
  });

  it("membro do departamento só sai depois de confirmar", async () => {
    render(<DepartmentsManager />, { wrapper });
    fireEvent.click(screen.getByText("Comercial"));
    fireEvent.click(screen.getByRole("button", { name: "Remover do departamento" }));

    expect(removerMembro).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      'Ana Costa sai do departamento "Comercial" e perde o papel de gestor dele.',
    );

    fireEvent.click(screen.getByRole("button", { name: "Manter" }));
    expect(removerMembro).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Remover do departamento" }));
    fireEvent.click(screen.getByRole("button", { name: "Remover" }));
    expect(removerMembro).toHaveBeenCalledWith("m1");
  });
});
