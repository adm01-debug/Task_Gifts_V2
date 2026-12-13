import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mutateSpy = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/hooks/useProfiles", () => ({ useProfiles: () => ({ data: [] }) }));
vi.mock("@/hooks/usePositions", () => ({
  usePositions: () => ({
    data: [{ id: "p1", name: "Analista de Vendas", description: null, department_id: null, level: 1, is_active: true }],
    isLoading: false,
  }),
  useActivePositions: () => ({ data: [{ id: "p1", name: "Analista de Vendas" }] }),
  useTaskTemplates: () => ({ data: [] }),
  useUserPositions: () => ({ data: [{ user_id: "a", position_id: "p1" }, { user_id: "b", position_id: "p1" }] }),
  useCreatePosition: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdatePosition: () => ({ mutate: vi.fn(), isPending: false }),
  useDeletePosition: () => ({ mutate: mutateSpy, isPending: false }),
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
vi.mock("@/components/positions/PositionFormDialog", () => ({ PositionFormDialog: () => null }));
vi.mock("@/components/positions/TaskTemplateFormDialog", () => ({ TaskTemplateFormDialog: () => null }));
vi.mock("@/components/admin/positions/AssignmentsTab", () => ({ AssignmentsTab: () => null }));

import { PositionsManager } from "@/components/admin/PositionsManager";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => vi.clearAllMocks());

describe("exclusao de cargo pede confirmacao", () => {
  it("mostra nome e quantas pessoas ocupam o cargo antes de excluir", async () => {
    render(<PositionsManager />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: /Excluir cargo Analista de Vendas/i }));
    expect(mutateSpy).not.toHaveBeenCalled();

    expect(await screen.findByText(/Excluir o cargo "Analista de Vendas"\?/)).toBeInTheDocument();
    expect(screen.getByText(/2 pessoa\(s\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Excluir cargo$/i }));
    await waitFor(() => expect(mutateSpy).toHaveBeenCalled());
    expect(mutateSpy.mock.calls[0][0]).toBe("p1");
  });

  it("manter o cargo nao chama a exclusao", async () => {
    render(<PositionsManager />, { wrapper });
    fireEvent.click(screen.getByRole("button", { name: /Excluir cargo Analista de Vendas/i }));
    expect(await screen.findByText(/Excluir o cargo "Analista de Vendas"\?/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Manter/i }));
    await waitFor(() => expect(screen.queryByText(/Excluir o cargo "Analista de Vendas"\?/)).not.toBeInTheDocument());
    expect(mutateSpy).not.toHaveBeenCalled();
  });
});
