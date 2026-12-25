import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const estado = { decks: [{ id: "d1", title: "Baralho A", description: null, department_id: null, is_active: true }] };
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

describe("exclusao", () => {
  it("pede confirmacao antes de excluir", async () => {
    const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={c}><MemoryRouter><Pagina /></MemoryRouter></QueryClientProvider>);
    const btn = screen.getByLabelText("Excluir baralho Baralho A");
    fireEvent.click(btn);
    expect(delSpy).not.toHaveBeenCalled();
    console.log("DIALOGO", !!document.querySelector('[role="dialog"], [role="alertdialog"]'));
    expect(document.body.textContent).toMatch(/Excluir o baralho/i);
    const manter = screen.getByRole("button", { name: "Manter" });
    fireEvent.click(manter);
    expect(delSpy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("Excluir baralho Baralho A"));
    fireEvent.click(screen.getByRole("button", { name: /^Excluir$/ }));
    expect(delSpy).toHaveBeenCalledWith("d1");
  });
});
