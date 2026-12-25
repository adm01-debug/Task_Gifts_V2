import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const AccessibilityProvider = ({ children }: any) => <div>{children}</div>;

const deleteDeck = vi.hoisted(() => vi.fn());

vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: any) => <div>{children}</div>,
  MobilePageLayout: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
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

let MemoryDeckAdminPage: any = () => null;
const clienteTeste = new QueryClient({
  defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
});

function renderizar() {
  return render(
    <QueryClientProvider client={clienteTeste}>
      <MemoryRouter>
        <AccessibilityProvider>
          <MemoryDeckAdminPage />
        </AccessibilityProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  const carregado = await import("@/pages/MemoryDeckAdminPage");
  MemoryDeckAdminPage = carregado.default;
});

/** E118 — exclusões de um clique passam a pedir confirmação com o nome do item. */
describe("E118 — confirmar exclusão com o nome do item", () => {
  it("a lixeira do baralho abre a pergunta e não apaga antes da resposta", async () => {
    renderizar();

    fireEvent.click(
      screen.getByRole("button", { name: /Excluir baralho Compras essenciais/i }),
    );

    expect(
      await screen.findByText(/Excluir o baralho "Compras essenciais"\?/),
    ).toBeInTheDocument();
    expect(deleteDeck).not.toHaveBeenCalled();
  });

  it("Manter não apaga nada", async () => {
    renderizar();

    fireEvent.click(
      screen.getByRole("button", { name: /Excluir baralho Compras essenciais/i }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Manter" }));

    await waitFor(() =>
      expect(screen.queryByText(/Excluir o baralho/i)).not.toBeInTheDocument(),
    );
    expect(deleteDeck).not.toHaveBeenCalled();
  });

  it("confirmar apaga uma única vez", async () => {
    renderizar();

    fireEvent.click(
      screen.getByRole("button", { name: /Excluir baralho Compras essenciais/i }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Excluir baralho" }));

    await waitFor(() => expect(deleteDeck).toHaveBeenCalledTimes(1));
    expect(deleteDeck).toHaveBeenCalledWith("d1");
  });
});