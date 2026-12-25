import { describe, it, expect, vi } from "vitest";
const estado = { decks: [{ id: "d1", title: "Baralho A", description: null, department_id: null, is_active: true }] };
const delSpy = vi.fn();
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
vi.mock("@/components/navigation", () => ({ PageShell: ({ children }: any) => <div>{children}</div> }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
import { useAdminMemoryDecks, useMemoryPairs, useSaveMemoryDeck, useDeleteMemoryDeck } from "@/hooks/useMemoryGame";
function Sonda() {
  const { data: decks, isLoading } = useAdminMemoryDecks();
  const [sel] = (globalThis as any).R.useState(null);
  const { data: pairs } = useMemoryPairs(sel);
  const sv = useSaveMemoryDeck();
  const del = useDeleteMemoryDeck();
  return <div>{String(decks)}{String(isLoading)}{String(pairs)}{String(!!sv)}{String(!!del)}</div>;
}
vi.mock("@/hooks/useMemoryGame", () => ({
  useAdminMemoryDecks: () => ({ data: estado.decks, isLoading: false }),
  useMemoryPairs: () => ({ data: [], isLoading: false }),
  useSaveMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteMemoryDeck: () => ({ mutateAsync: delSpy, isPending: false }),
}));
describe("probe2", () => {
  it("render", async () => {
    (globalThis as any).R = await import("react");
    const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const r = render(<QueryClientProvider client={c}><MemoryRouter><Sonda /></MemoryRouter></QueryClientProvider>);
    console.log("RENDEROK", r.container.textContent);
    expect(r.container.textContent!.length).toBeGreaterThan(0);
  });
});

import { fireEvent, screen } from "@testing-library/react";
describe("exclusao", () => {
  it("pede confirmacao antes de excluir", async () => {
    const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={c}><MemoryRouter><Sonda /></MemoryRouter></QueryClientProvider>);
    const btn = screen.getByLabelText("Excluir baralho Baralho A");
    fireEvent.click(btn);
    expect(delSpy).not.toHaveBeenCalled();
    expect(await screen.findByText(/Excluir o baralho/i)).toBeTruthy();
  });
});
