import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
const settings = { hapticsEnabled: false, reduceMotion: false, highContrast: false, largeText: false, screenReader: false };
vi.mock("@/components/accessibility/AccessibilityProvider", () => ({
  useAccessibility: () => ({ settings, updateSetting: vi.fn(), toggleSetting: vi.fn(), resetSettings: vi.fn() }),
  useAccessibilityOpcoes: () => null,
  AccessibilityProvider: ({ children }: any) => <div>{children}</div>,
}));
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/components/navigation/PageContainer", () => ({ PageContainer: ({ children }: any) => <div>{children}</div> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useMemoryGame", () => ({
  useAdminMemoryDecks: () => ({ data: [], isLoading: false }),
  useMemoryPairs: () => ({ data: [], isLoading: false }),
  useSaveMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteMemoryDeck: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
import Pagina from "@/pages/MemoryDeckAdminPage";
describe("probe", () => {
  it("shell", () => {
    expect(true).toBe(true);
  });
  beforeEach(() => console.log("=== FIM DO PROPRIO ARQUIVO ==="));
  it("render", () => {
    const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const r = render(
      <QueryClientProvider client={c}>
        <MemoryRouter>
          <Pagina />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    console.log("MEMDBG ok");
    expect(r.container.textContent!.length).toBeGreaterThan(0);
  });
});
