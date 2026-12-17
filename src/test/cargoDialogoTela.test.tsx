import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const criarSpy = vi.hoisted(() => vi.fn((_dados: Record<string, unknown>) => Promise.resolve()));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [{ id: "d1", name: "Comercial" }] }) }));
vi.mock("@/hooks/useProfiles", () => ({ useProfiles: () => ({ data: [] }) }));
vi.mock("@/hooks/usePositions", () => ({
  usePositions: () => ({ data: [], isLoading: false }),
  useActivePositions: () => ({ data: [] }),
  useTaskTemplates: () => ({ data: [] }),
  useUserPositions: () => ({ data: [] }),
  useCreatePosition: () => ({ mutateAsync: criarSpy, isPending: false }),
  useUpdatePosition: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeletePosition: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateTaskTemplate: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateTaskTemplate: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteTaskTemplate: () => ({ mutate: vi.fn(), isPending: false }),
  useAssignUserPosition: () => ({ mutate: vi.fn(), isPending: false }),
  useRemoveUserPosition: () => ({ mutate: vi.fn(), isPending: false }),
  useTaskScores: () => ({ data: [] }),
  useCreateTaskScore: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCompleteTaskScore: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useApplyPenalty: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/components/positions/TaskTemplateFormDialog", () => ({ TaskTemplateFormDialog: () => null }));
vi.mock("@/components/admin/positions/AssignmentsTab", () => ({ AssignmentsTab: () => null }));

import { PositionsManager } from "@/components/admin/PositionsManager";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => vi.clearAllMocks());

describe("cadastro de cargo", () => {
  it("o botao Novo cargo abre o formulario de cargo", () => {
    render(<PositionsManager />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: /Novo cargo/i }));

    expect(screen.getByText(/Nome do Cargo/i)).toBeInTheDocument();
    expect(screen.getByText(/Configure o cargo e suas características/i)).toBeInTheDocument();
  });

  it("salvar o formulario envia o cargo para o banco", async () => {
    render(<PositionsManager />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: /Novo cargo/i }));
    fireEvent.change(screen.getByLabelText(/Nome do Cargo/i), { target: { value: "Analista de Compras" } });
    fireEvent.click(screen.getByRole("button", { name: /^Criar$/i }));

    await waitFor(() => expect(criarSpy).toHaveBeenCalledTimes(1));
    expect(criarSpy.mock.calls[0][0]).toMatchObject({ name: "Analista de Compras", department_id: null });
  });
});
