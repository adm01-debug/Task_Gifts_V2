import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/components/accessibility/AccessibilityProvider", () => ({
  useAccessibility: () => ({ settings: { hapticsEnabled: false }, updateSetting: vi.fn(), toggleSetting: vi.fn(), resetSettings: vi.fn() }),
  useAccessibilityOpcoes: () => null,
  AccessibilityProvider: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("@/lib/memoryDeckAuthoring", () => ({
  diffPairs: () => ({ toInsert: [], toUpdate: [], toDeleteIds: [] }),
  validateDeckDraft: () => ({ valid: true, issues: [], normalizedPairs: [] }),
  MEMORY_CARD_TEXT_MAX: 60, MEMORY_MIN_PAIRS: 4,
}));
vi.mock("@/hooks/useMemoryGame", () => ({
  useAdminMemoryDecks: () => ({ data: [], isLoading: false }),
  useMemoryPairs: () => ({ data: [], isLoading: false }),
  useSaveMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import Pagina from "@/pages/MemoryDeckAdminPage";

describe("probe2", () => {
  it("render", () => {
    const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const r = render(
      <QueryClientProvider client={c}>
        <MemoryRouter>
          <Pagina />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    console.log("RENDEROK", r.container.textContent!.slice(0, 80));
    expect(r.container.textContent!.length).toBeGreaterThan(0);
  });
});
