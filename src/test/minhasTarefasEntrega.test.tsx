import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import MinhasTarefas from "@/pages/MinhasTarefas";

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const entregar = vi.hoisted(() => vi.fn());
const tarefas = vi.hoisted(() => ({ lista: [] as Record<string, unknown>[] }));

vi.mock("@/components/navigation", () => ({
  PageShell: ({ children, title }: { children: ReactNode; title: string }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("@/hooks/useExternalTasks", () => ({
  useMinhasTarefasExternas: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
  useConcluirTarefaExterna: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("@/hooks/usePositions", () => ({
  useMyTaskScores: () => ({ data: tarefas.lista, isLoading: false, isError: false, refetch: vi.fn() }),
  useCompleteTaskScore: () => ({ mutate: entregar, isPending: false }),
  useTaskPenalties: () => ({ data: [] }),
  useUserTaskStats: () => ({
    data: { total: 1, completed: 0, on_time: 0, late: 0, rework: 0, pending: 1, total_xp_earned: 0, total_xp_penalty: 0, total_coins: 0 },
  }),
}));

function tarefa(overrides: Record<string, unknown> = {}) {
  return {
    id: "t1",
    user_id: "u1",
    title: "Fechar relatório mensal",
    status: "pending",
    deadline_at: "2026-12-20T18:00:00.000Z",
    xp_earned: 0,
    xp_penalty: 0,
    coins_earned: 0,
    is_late: false,
    late_hours: null,
    rework_count: 0,
    ...overrides,
  };
}

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MinhasTarefas />
    </QueryClientProvider>,
  );
}

describe("Minhas tarefas — entrega pelo colaborador", () => {
  it("entrega a tarefa pendente informando o status escolhido", async () => {
    tarefas.lista = [tarefa()];
    const user = userEvent.setup();
    montar();

    expect(screen.getByText("Fechar relatório mensal")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Entregar tarefa" }));
    await user.click(await screen.findByRole("menuitem", { name: "Entreguei no prazo" }));

    expect(entregar).toHaveBeenCalledWith({ taskScoreId: "t1", status: "on_time" });
  });

  it("mostra o estado vazio quando não há tarefa atribuída", () => {
    tarefas.lista = [];
    montar();
    expect(screen.getByText("Nenhuma tarefa atribuída")).toBeTruthy();
  });

  it("não oferece entrega para tarefa já concluída", () => {
    tarefas.lista = [tarefa({ status: "late", is_late: true, late_hours: 5, xp_penalty: 10 })];
    montar();
    expect(screen.queryByRole("button", { name: "Entregar tarefa" })).toBeNull();
    expect(screen.getAllByText("Com atraso").length).toBeGreaterThan(0);
  });
});
