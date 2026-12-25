import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("@/components/mobile/MobileBottomNav", () => ({ mainNavItems: [] }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/components/accessibility/AccessibilityProvider", () => ({
  useAccessibility: () => ({ settings: { hapticsEnabled: false }, updateSetting: vi.fn(), toggleSetting: vi.fn(), resetSettings: vi.fn() }),
  useAccessibilityOpcoes: () => null,
  AccessibilityProvider: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("@/hooks/useMemoryGame", () => ({
  __esModule: true,
  useAdminMemoryDecks: () => ({ data: [], isLoading: false }),
  useMemoryPairs: () => ({ data: [], isLoading: false }),
  useSaveMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("probe", () => {
  it("shell puro", async () => {
    const { default: PageShell } = await import("@/hooks/useMemoryGame");
    const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const r = render(
      <QueryClientProvider client={c}>
        <MemoryRouter>
          <div>{(PageShell as any).useAdminMemoryDecks ? "ok" : "ko"}</div>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(r.container.textContent).toContain("oi");
  });
});
