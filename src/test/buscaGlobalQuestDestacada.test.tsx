import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { QuestsList } from "@/components/manager/QuestsList";

const quests = [
  { id: "q-rascunho", title: "Quest em rascunho", status: "draft", icon: "🎯", xp_reward: 10, quest_steps: [] },
  { id: "q-ativa", title: "Quest ativa", status: "active", icon: "🏁", xp_reward: 20, quest_steps: [] },
];

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/services/questsService", () => ({
  questsService: {
    getByCreator: () => Promise.resolve(quests),
    activate: vi.fn(),
    archive: vi.fn(),
    delete: vi.fn(),
  },
}));
vi.mock("@/components/manager/QuestCard", () => ({
  QuestCard: ({ quest }: { quest: { id: string; title: string } }) => (
    <div data-testid={`card-${quest.id}`}>{quest.title}</div>
  ),
}));
vi.mock("@/components/manager/QuestStatsModal", () => ({ QuestStatsModal: () => null }));

function renderizar(url: string) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter initialEntries={[url]}>
        <QuestsList />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("QuestsList com ?quest= vindo da busca global", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it("destaca a quest escolhida mesmo quando o filtro de status a esconderia", async () => {
    renderizar("/manager?quest=q-rascunho");
    expect(await screen.findByTestId("card-q-rascunho")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Ativas" }));
    // Filtro em "Ativas": a quest destacada continua visivel.
    expect(screen.getByTestId("card-q-rascunho")).toBeInTheDocument();
    expect(screen.getByTestId("card-q-ativa")).toBeInTheDocument();
  });

  it("rola a quest destacada para a area visivel", async () => {
    renderizar("/manager?quest=q-ativa");
    await screen.findByTestId("card-q-ativa");
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });
});