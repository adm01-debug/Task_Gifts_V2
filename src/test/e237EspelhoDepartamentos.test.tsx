import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const departamentos = vi.hoisted(() => [
  { id: "d1", name: "Comercial", description: null, color: null },
]);

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useDepartments", () => ({
  useDepartments: () => ({ data: departamentos, isLoading: false }),
}));
vi.mock("@/hooks/useDpEspelhoRetrato", () => ({
  useDpEspelhoRetrato: () => ({
    data: {
      origem: "departamento_pessoal",
      departamentos: 1,
      cargos: 2,
      cargos_ativos: 1,
      colaboradores: 3,
      colaboradores_ativos: 2,
      atualizado_em: "2026-12-04T10:00:00.000Z",
      ultima_execucao: { id: 7, resultado: "ok", concluido_em: "2026-12-04T10:00:00.000Z", erro: null },
    },
    isLoading: false,
  }),
}));
vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: [] }),
}));
vi.mock("@/hooks/useAdminUsers", () => ({
  useAllTeamMembers: () => ({ data: [] }),
  useAssignDepartment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveDepartmentMember: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSetDepartmentManager: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/usePositions", () => ({
  usePositions: () => ({ data: [], isLoading: false }),
  useActivePositions: () => ({ data: [] }),
  useTaskTemplates: () => ({ data: [] }),
  useUserPositions: () => ({ data: [] }),
  useCreatePosition: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdatePosition: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeletePosition: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateTaskTemplate: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateTaskTemplate: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteTaskTemplate: () => ({ mutate: vi.fn(), isPending: false }),
  useAssignUserPosition: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateUserPositionWeight: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteUserPosition: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import { DepartmentsManager } from "@/components/admin/DepartmentsManager";
import { formatDate } from "@/lib/format";

describe("etapa E237: departamentos são espelho do Departamento Pessoal", () => {
  it("mostra a origem e a última atualização vindas do DP", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <DepartmentsManager />
      </QueryClientProvider>,
    );

    expect(screen.getByText("Origem: Departamento Pessoal")).toBeInTheDocument();
    // formatDate formata no fuso local (como a tela); o CI roda em UTC, então a expectativa
    // deriva do mesmo formatador em vez de fixar o horário de Brasília.
    expect(screen.getByText(`Última atualização: ${formatDate("2026-12-04T10:00:00.000Z", "datetime")}`)).toBeInTheDocument();
  });

  it("não oferece criar, editar nem excluir departamento", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <DepartmentsManager />
      </QueryClientProvider>,
    );

    expect(screen.queryByText(/Novo departamento/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Editar departamento/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Excluir departamento/i)).not.toBeInTheDocument();
  });
});