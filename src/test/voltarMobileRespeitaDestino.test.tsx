import { act, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { PageShell } from "@/components/navigation/PageShell";

/**
 * Etapa 12: no celular, a seta do cabecalho respeita backPath/backFallback da
 * pagina. Deep link em /admin/api-keys com backFallback="/admin" volta para
 * /admin (antes ia para o Dashboard), igual ao desktop.
 */

vi.mock("@/hooks/use-mobile", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-mobile")>()),
  useIsMobile: () => true,
}));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ trigger: vi.fn(), buttonPress: vi.fn() }),
}));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, loading: false, signOut: vi.fn() }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/accessibility/AccessibilityProvider", () => ({
  AccessibilityProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/hooks/useNotifications", () => {
  // Identidades fixas: objeto novo por render reintroduz o efeito de realtime e trava o teste.
  const estado = { notifications: [] as unknown[], unreadCount: 0, isLoading: false, realtimeEnabled: false };
  const mutacao = { mutate: () => undefined, mutateAsync: async () => undefined };
  const exclusaoAdiada = {
    agendar: () => undefined,
    desfazer: () => undefined,
    cancelar: () => undefined,
  };
  return {
    useNotifications: () => estado,
    useMarkAsRead: () => mutacao,
    useMarkAllAsRead: () => mutacao,
    useDeleteNotification: () => mutacao,
    useClearAllNotifications: () => mutacao,
    useExclusaoAdiadaDeNotificacoes: () => exclusaoAdiada,
  };
});
vi.mock("@/hooks/useAccessibility", () => ({
  useAccessibility: () => ({ reducedMotion: false, settings: {} }),
}));

function Tela() {
  const { pathname } = useLocation();
  return <span data-testid="rota">{pathname}</span>;
}

function montar(rota: string, fallback?: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[rota]}>
      <Routes>
        <Route
          path="*"
          element={
            <PageShell title="Chaves de API" backFallback={fallback}>
              <Tela />
            </PageShell>
          }
        />
      </Routes>
    </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Voltar no cabecalho do celular", () => {
  it("usa o destino declarado pela pagina (seta do cabecalho no celular)", async () => {
    montar("/admin/api-keys", "/admin");
    act(() => { screen.getByRole("link", { name: /^Voltar/ }).click(); });
    await waitFor(() => expect(screen.getByTestId("rota").textContent).toBe("/admin"));
  });

  it("mantem so a seta do cabecalho numa aba principal, sem trilha duplicada", () => {
    montar("/quiz");
    const voltas = screen.queryAllByRole("link", { name: /^Voltar/ });
    expect(voltas).toHaveLength(1);
  });
});
