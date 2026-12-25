import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/components/navigation", () => ({ PageShell: ({ children }: any) => <div>{children}</div> }));
vi.mock("@/hooks/useMemoryGame", () => ({
  useAdminMemoryDecks: () => ({ data: [], isLoading: false }),
  useMemoryPairs: () => ({ data: [], isLoading: false }),
  useSaveMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import Pagina from "@/pages/MemoryDeckAdminPage";
vi.mock("@/components/ConfirmDialog", () => ({ ConfirmDialog: () => null }));
vi.mock("@/components/ui/empty-state", () => ({ EmptyState: () => <div>vazio</div> }));
console.log("PROBE import ok");

describe("probe2", () => {
  it("render SEOHead", () => {
    const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={c}>
        <MemoryRouter>
          <Pagina />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    console.log("RENDEROK pagina");
    expect(document.body.textContent!.length).toBeGreaterThan(0);
  });
});
