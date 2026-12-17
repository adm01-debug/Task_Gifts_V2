import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MinhasMissoes from "@/pages/MinhasMissoes";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";

/**
 * A quest atribuida pelo gestor usa `quest_assignments`: sem esta tela o
 * colaborador nao via a missao nem alcancava o credito de XP da RPC
 * `complete_quest_assignment`.
 */

const concluir = vi.fn();
const avancar = vi.fn();
const minhasAtribuicoes = vi.fn();

vi.mock("@/hooks/useQuests", () => ({
  useMyAssignments: () => minhasAtribuicoes(),
  useQuest: () => ({
    data: { id: "q1", title: "Onboarding seguro", description: "Trilha", icon: "\ud83d\udd12", xp_reward: 300 },
  }),
  useQuestSteps: () => ({
    data: [
      { id: "s1", title: "Ler a politica", order_index: 0 },
      { id: "s2", title: "Assinar o termo", order_index: 1 },
    ],
  }),
  useUpdateQuestProgress: () => ({ mutate: avancar, isPending: false }),
  useCompleteQuest: () => ({ mutate: concluir, isPending: false }),
}));

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/minhas-missoes"]}>
        <AccessibilityProvider>
          <MinhasMissoes />
        </AccessibilityProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const atribuicao = {
  id: "a1",
  quest_id: "q1",
  user_id: "u1",
  current_step: 0,
  started_at: "2026-12-01T10:00:00Z",
  completed_at: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  minhasAtribuicoes.mockReturnValue({ data: [atribuicao], isLoading: false, isError: false, refetch: vi.fn() });
});

describe("Minhas missoes", () => {
  it("avanca uma etapa por vez e conclui a missao na ultima", () => {
    const { rerender } = montar();

    fireEvent.click(screen.getByRole("button", { name: /Concluir esta etapa/i }));
    expect(avancar).toHaveBeenCalledWith({ assignmentId: "a1", currentStep: 1 });

    minhasAtribuicoes.mockReturnValue({
      data: [{ ...atribuicao, current_step: 1 }],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    rerender(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/minhas-missoes"]}>
          <AccessibilityProvider>
            <MinhasMissoes />
          </AccessibilityProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Concluir missão/i }));
    expect(concluir).toHaveBeenCalledWith("a1");
  });

  it("mostra estado vazio quando nada foi atribuido", () => {
    minhasAtribuicoes.mockReturnValue({ data: [], isLoading: false, isError: false, refetch: vi.fn() });
    montar();
    expect(screen.getByText(/Nenhuma missão atribuída/i)).toBeInTheDocument();
  });
});
