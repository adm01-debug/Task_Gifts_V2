import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import MinhasTarefas from "@/pages/MinhasTarefas";

const tarefas = vi.hoisted(() => ({ lista: [] as Record<string, unknown>[] }));
const pontos = vi.hoisted(() => ({ lista: [] as Record<string, unknown>[] }));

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

vi.mock("@/hooks/useTarefasPontuadas", () => ({
  useMinhasTarefasPontuadas: () => ({ data: pontos.lista, isLoading: false, isError: false, refetch: vi.fn() }),
}));

vi.mock("@/hooks/usePositions", () => ({
  useMyTaskScores: () => ({ data: tarefas.lista, isLoading: false, isError: false, refetch: vi.fn() }),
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

const ponto = (overrides: Record<string, unknown> = {}) => ({
  id: "p1",
  origem: "promo-tarefas",
  tarefa_id: "x1",
  concluida_em: "2026-12-20T18:00:00.000Z",
  xp: 55,
  coins: 25,
  resultado: "pontuado",
  motivo: null,
  estornada: false,
  ...overrides,
});

describe("Minhas tarefas — só pontos (E289)", () => {
  it("não oferece criar, editar nem concluir tarefa, mesmo com tarefa pendente", () => {
    tarefas.lista = [tarefa()];
    pontos.lista = [];
    montar();
    expect(screen.getByText("Fechar relatório mensal")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /entreg|conclu|criar|nova|atribuir|editar/i })).toBeNull();
  });

  it("mostra os pontos por tarefa concluída, o estorno e o motivo de não pontuar", () => {
    tarefas.lista = [];
    pontos.lista = [
      ponto(),
      ponto({ id: "p2", estornada: true }),
      ponto({ id: "p3", resultado: "nao_pontuado", motivo: "sem_regra", xp: 0, coins: 0 }),
    ];
    montar();
    expect(screen.getAllByText("+55 XP · +25 moedas")).toHaveLength(2);
    expect(screen.getByText("Pontuado")).toBeInTheDocument();
    expect(screen.getByText("Estornado")).toBeInTheDocument();
    expect(screen.getByText("Sem regra de pontuação")).toBeInTheDocument();
  });

  it("mostra o estado vazio quando nada foi concluído", () => {
    tarefas.lista = [];
    pontos.lista = [];
    montar();
    expect(screen.getByText("Nenhuma tarefa pontuada ainda")).toBeInTheDocument();
  });
});
