import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/components/SectionErrorBoundary", () => ({ SectionErrorBoundary: ({ children }: any) => <div>{children}</div> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: any) => <div>{children}</div>,
  MobilePageLayout: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("@/hooks/useMemoryGame", () => ({
  useAdminMemoryDecks: () => ({ data: [], isLoading: false }),
  useMemoryPairs: () => ({ data: [], isLoading: false }),
  useSaveMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import Pagina from "@/pages/MemoryDeckAdminPage";

describe("probe", () => {
  it("renderiza a pagina vazia", () => {
    const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={c}>
        <MemoryRouter>
          <Pagina />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(container.textContent!.length).toBeGreaterThan(0);
  });
});
