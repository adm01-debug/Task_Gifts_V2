import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: any) => <div>{children}</div>,
  MobilePageLayout: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/components/SectionErrorBoundary", () => ({ SectionErrorBoundary: ({ children }: any) => <div>{children}</div> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useMemoryGame", () => ({
  useAdminMemoryDecks: () => ({ data: [], isLoading: false }),
  useMemoryPairs: () => ({ data: [], isLoading: false }),
  useSaveMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const { PageShell } = await import("@/components/navigation");

describe("probe", () => {
  it("sem providers", () => {
    const r = render(<PageShell title="x">oi</PageShell>);
    expect(r.container.textContent!.length).toBeGreaterThan(0);
  });
  it("com providers", () => {
    const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const r = render(
      <QueryClientProvider client={c}>
        <MemoryRouter>
          <PageShell title="x">oi</PageShell>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(r.container.textContent!.length).toBeGreaterThan(0);
  });
});
