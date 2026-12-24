import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import fs from "node:fs";
import path from "node:path";
import MinhasTarefas from "@/pages/MinhasTarefas";

/**
 * E093 do PLANO-150: no celular a primeira tarefa aparecia depois de ~470 px
 * de resumo, o relogio do prazo caia sozinho em uma linha e "+250 XP -250 XP"
 * saia colado. O que se garante aqui e' o texto da tela, nao a classe.
 */

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const tarefas = vi.hoisted(() => ({ lista: [] as Record<string, unknown>[] }));

vi.mock("@/components/navigation", () => ({
  PageShell: ({ children, title }: { children: ReactNode; title: string }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

vi.mock("@/components/navigation/PageContainer", () => ({
  PageContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

vi.mock("@/hooks/useExternalTasks", () => ({
  useMinhasTarefasExternas: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
  useConcluirTarefaExterna: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("@/hooks/usePositions", () => ({
  useMyTaskScores: () => ({ data: tarefas.lista, isLoading: false, isError: false, refetch: vi.fn() }),
  useCompleteTaskScore: () => ({ mutate: vi.fn(), isPending: false }),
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

describe("E093 primeira tarefa mais cedo", () => {
  it("faz o plural de devolucao conforme a quantidade", () => {
    tarefas.lista = [tarefa({ rework_count: 1 })];
    const { unmount } = montar();
    expect(screen.getByText(/1 devolução(?!\w)/)).toBeTruthy();
    unmount();

    tarefas.lista = [tarefa({ rework_count: 2 })];
    montar();
    expect(screen.getByText(/2 devoluções/)).toBeTruthy();
  });

  it("separa ganho e perda de XP com ponto medio e formato brasileiro", () => {
    tarefas.lista = [tarefa({ status: "late", xp_earned: 1250, xp_penalty: 250 })];
    const { container } = montar();
    const linha = container.textContent ?? "";
    expect(linha).toContain("+1.250 XP · -250 XP");
  });

  it("o resumo abre em duas colunas no celular e o esqueleto acompanha", () => {
    const fonte = fs.readFileSync(
      path.join(path.resolve(__dirname, "..", ".."), "src/pages/MinhasTarefas.tsx"),
      "utf8",
    );
    expect(fonte).not.toContain("grid gap-3 sm:grid-cols-2 lg:grid-cols-4");
    expect((fonte.match(/grid grid-cols-2 gap-3 lg:grid-cols-4/g) ?? []).length).toBe(2);
    expect(fonte).toContain("title={new Intl.DateTimeFormat");
  });
});