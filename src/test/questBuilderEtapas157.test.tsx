import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import QuestBuilder from "@/pages/QuestBuilder";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";

/**
 * Etapa 157 do plano de UX: o formulario longo do QuestBuilder passou a ser
 * dividido em 3 etapas, cada uma validando os proprios campos.
 */

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "gestor-1" }, session: null, loading: false }),
}));

vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ hasRole: () => false }),
}));

const questDoBanco = {
  id: "quest-1",
  created_by: "gestor-1",
  title: "Onboarding seguro",
  description: "Trilha de seguranca",
  icon: "📚",
  difficulty: "hard",
  xp_reward: 300,
  coin_reward: 80,
  status: "draft",
  deadline_days: null,
  max_participants: null,
  tags: [],
  quest_steps: [],
  quest_assignments: [],
};

const useQuestMock = vi.fn();
vi.mock("@/hooks/useQuests", () => ({
  useQuest: (id?: string) => useQuestMock(id),
  useCreateQuest: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateQuest: () => ({ mutate: vi.fn(), isPending: false }),
}));

function montar(rota = "/quest-builder") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[rota]}>
        <AccessibilityProvider>
          <QuestBuilder />
        </AccessibilityProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Botao do rodape da etapa 3 (o cabecalho nao publica mais). */
function getPublicar() {
  const botoes = screen.queryAllByRole("button", { name: /^Publicar missão$/ });
  return botoes[botoes.length - 1];
}

const titulo = () => screen.getAllByLabelText(/Título da Missão/)[0] as HTMLInputElement;

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  useQuestMock.mockReturnValue({ data: null, isLoading: false, error: null });
});

describe("QuestBuilder em etapas (etapa 157)", () => {
  it("mostra o passo atual e so publica na ultima etapa", async () => {
    montar();
    expect(await screen.findByRole("status", { name: /^Passo/ })).toHaveTextContent("Passo 1 de 3");
    expect(screen.queryByRole("button", { name: /^Publicar missão$/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Avançar/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Voltar/i })).toBeDisabled();
  });

  it("bloqueia o avanco com os campos obrigatorios vazios e foca o primeiro", async () => {
    montar();
    await screen.findByRole("status", { name: /^Passo/ });
    fireEvent.click(screen.getByRole("button", { name: /Avançar/i }));

    expect(await screen.findByText("Informe um título para a missão.")).toBeInTheDocument();
    expect(screen.getByText("Descreva o objetivo da missão.")).toBeInTheDocument();
    expect(titulo()).toHaveAttribute("aria-invalid", "true");
    expect(titulo()).toHaveAttribute("aria-describedby", "title-erro");
    expect(screen.getByRole("status", { name: /^Passo/ })).toHaveTextContent("Passo 1 de 3");
    await waitFor(() => expect(titulo()).toHaveFocus());
  });

  it("avanca preservando os dados e so libera a publicacao no passo 3", async () => {
    montar();
    await screen.findByRole("status", { name: /^Passo/ });
    fireEvent.change(titulo(), { target: { value: "Jornada do bem-estar" } });
    fireEvent.change(screen.getByLabelText(/Descrição/), { target: { value: "Trilha de autocuidado" } });

    fireEvent.click(screen.getByRole("button", { name: /Avançar/i }));
    await waitFor(() => expect(screen.getByRole("status", { name: /^Passo/ })).toHaveTextContent("Passo 2 de 3"));
    expect(screen.queryByLabelText(/Título da Missão/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Avançar/i }));
    await waitFor(() => expect(screen.getByRole("status", { name: /^Passo/ })).toHaveTextContent("Passo 3 de 3"));
    expect(screen.getByText("Resumo da publicação")).toBeInTheDocument();
    expect(getPublicar()).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Voltar$/i }));
    await waitFor(() => expect(screen.getByRole("status", { name: /^Passo/ })).toHaveTextContent("Passo 2 de 3"));
    fireEvent.click(screen.getByRole("button", { name: /^Voltar$/i }));
    await waitFor(() => expect(titulo()).toHaveValue("Jornada do bem-estar"));
    expect(screen.getByLabelText(/Descrição/)).toHaveValue("Trilha de autocuidado");
  });

  it("em edicao todas as etapas ficam clicaveis", async () => {
    useQuestMock.mockReturnValue({ data: questDoBanco, isLoading: false, error: null });
    montar("/quest-builder?edit=quest-1");

    const passos = await screen.findByRole("button", { name: /Passos e revis/i });
    await waitFor(() => expect(passos).toHaveAttribute("aria-disabled", "false"));
    fireEvent.click(passos);
    await waitFor(() => expect(screen.getByRole("status", { name: /^Passo/ })).toHaveTextContent("Passo 3 de 3"));
  });

  it("no cadastro novo as etapas futuras comecam travadas", async () => {
    montar();
    await screen.findByRole("status", { name: /^Passo/ });
    expect(screen.getByRole("button", { name: /Passos e revis/i })).toHaveAttribute("aria-disabled", "true");
  });
});
