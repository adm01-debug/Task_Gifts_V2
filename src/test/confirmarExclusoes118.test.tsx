import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";

const deleteDeck = vi.hoisted(() => vi.fn());

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useMemoryGame", () => ({
  useAdminMemoryDecks: () => ({
    data: [
      {
        id: "d1",
        title: "Compras essenciais",
        department_id: null,
        is_active: true,
        pairs: [],
        created_at: null,
      },
    ],
    isLoading: false,
  }),
  useMemoryPairs: () => ({ data: [], isLoading: false }),
  useSaveMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteMemoryDeck: () => ({ mutateAsync: deleteDeck, isPending: false }),
}));

import MemoryDeckAdminPage from "@/pages/MemoryDeckAdminPage";

const clienteTeste = new QueryClient({
  defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
});

beforeEach(() => vi.clearAllMocks());

/** E118 — exclusões de um clique passam a pedir confirmação com o nome do item. */
describe("E118 — confirmar exclusão com o nome do item", () => {
  it("a lixeira do baralho abre a pergunta e não apaga antes da resposta", async () => {
    render(
      <QueryClientProvider client={clienteTeste}>
        <MemoryRouter>
          <AccessibilityProvider>
            <MemoryDeckAdminPage />
          </AccessibilityProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Excluir baralho Compras essenciais/i }));

    expect(await screen.findByText(/Excluir o baralho "Compras essenciais"\?/)).toBeInTheDocument();
    expect(deleteDeck).not.toHaveBeenCalled();
  });

  it("Manter não apaga nada", async () => {
    render(
      <QueryClientProvider client={clienteTeste}>
        <MemoryRouter>
          <AccessibilityProvider>
            <MemoryDeckAdminPage />
          </AccessibilityProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Excluir baralho Compras essenciais/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Manter" }));

    await waitFor(() => expect(screen.queryByText(/Excluir o baralho/i)).not.toBeInTheDocument());
    expect(deleteDeck).not.toHaveBeenCalled();
  });

  it("confirmar apaga uma única vez", async () => {
    render(
      <QueryClientProvider client={clienteTeste}>
        <MemoryRouter>
          <AccessibilityProvider>
            <MemoryDeckAdminPage />
          </AccessibilityProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Excluir baralho Compras essenciais/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Excluir baralho" }));

    await waitFor(() => expect(deleteDeck).toHaveBeenCalledTimes(1));
    expect(deleteDeck).toHaveBeenCalledWith("d1");
  });
});