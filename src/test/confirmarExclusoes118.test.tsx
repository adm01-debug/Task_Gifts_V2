/**
 * Etapa 118 do PLANO-150: toda exclusão de um clique precisa pedir confirmação
 * com o nome do item, e "Manter" não pode apagar nada.
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const estado = {
  decks: [{ id: "d1", title: "Baralho A", description: null, department_id: null, is_active: true }],
};
const delSpy = vi.fn();

vi.mock("@/components/navigation", () => ({ PageShell: ({ children }: any) => <div>{children}</div> }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/hooks/useMemoryGame", () => ({
  useAdminMemoryDecks: () => ({ data: estado.decks, isLoading: false }),
  useMemoryPairs: () => ({ data: [], isLoading: false }),
  useSaveMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteMemoryDeck: () => ({ mutateAsync: delSpy, isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import Pagina from "@/pages/MemoryDeckAdminPage";

function montar() {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={c}>
      <MemoryRouter>
        <Pagina />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("etapa 118 · confirmação antes de excluir", () => {
  it("clicar em excluir abre o diálogo sem apagar", () => {
    montar();
    fireEvent.click(screen.getByLabelText("Excluir baralho Baralho A"));
    expect(delSpy).not.toHaveBeenCalled();
    expect(screen.getByText(/Excluir o baralho "Baralho A"/)).toBeTruthy();
  });

  it("'Manter' fecha o diálogo e não apaga", () => {
    montar();
    fireEvent.click(screen.getByLabelText("Excluir baralho Baralho A"));
    fireEvent.click(screen.getByRole("button", { name: "Manter" }));
    expect(delSpy).not.toHaveBeenCalled();
    expect(screen.queryByText(/Excluir o baralho "Baralho A"/)).toBeNull();
  });

  it("confirmar apaga o item escolhido", () => {
    montar();
    fireEvent.click(screen.getByLabelText("Excluir baralho Baralho A"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir baralho" }));
    expect(delSpy).toHaveBeenCalledWith("d1");
  });
});
