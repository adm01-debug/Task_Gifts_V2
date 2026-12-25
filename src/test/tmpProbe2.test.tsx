import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
vi.mock("@/components/navigation", () => ({ PageShell: ({ children }: any) => <div>{children}</div> }));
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
  useAdminMemoryDecks: () => ({ data: [], isLoading: false }),
  useMemoryPairs: () => ({ data: [], isLoading: false }),
  useSaveMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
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
