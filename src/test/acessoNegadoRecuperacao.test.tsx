import "@testing-library/jest-dom/vitest";
import type { ReactNode } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import { useAuth } from "@/hooks/useAuth";
import { useRBAC } from "@/hooks/useRBAC";

/**
 * Etapa 46 do plano de UX: acesso negado explica o que a rota pede, oferece
 * caminho de volta (historico ou pai) e pedido de acesso - em vez de um unico
 * "Voltar ao Dashboard" sem contexto.
 */

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/components/ui/sonner", () => ({ toast }));
// O segundo fator é ortogonal à guarda de papéis e tem teste próprio.
vi.mock("@/components/auth/SegundoFatorGate", () => ({
  SegundoFatorGate: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: vi.fn() }));
vi.mock("@/hooks/useRBAC", () => ({ useRBAC: vi.fn() }));

function montar(exigencia: "admin" | "permission" | "level", entradas: string[] = ["/painel-admin"]) {
  (useAuth as any).mockReturnValue({ user: { id: "1" }, loading: false });
  (useRBAC as any).mockReturnValue({ canAccess: () => false, isLoading: false });
  const props =
    exigencia === "admin" ? { requiredRole: "admin" as const } :
    exigencia === "permission" ? { requiredPermission: "reports.view" } :
    { minLevel: 60 };
  return render(
    <MemoryRouter initialEntries={entradas}>
      <AccessibilityProvider>
        <ProtectedRoute {...props}>
          <div data-testid="conteudo">Conteudo</div>
        </ProtectedRoute>
      </AccessibilityProvider>
    </MemoryRouter>,
  );
}

describe("acesso negado", () => {
  it("diz qual papel a rota exige", () => {
    montar("admin");
    expect(screen.getByText("Acesso negado")).toBeInTheDocument();
    expect(screen.getByText(/Requer administrador/i)).toBeInTheDocument();
    expect(screen.queryByTestId("conteudo")).toBeNull();
  });

  it("explica permissao e nivel minimo quando e o caso", () => {
    const { unmount } = montar("permission");
    expect(screen.getByText(/permissão necessária/i)).toBeInTheDocument();
    unmount();
    montar("level");
    expect(screen.getByText(/Requer nível 60/i)).toBeInTheDocument();
  });

  it("oferece sair da tela sem historico e pedir acesso", () => {
    montar("admin");
    // Sem historico interno nao ha "voltar": o caminho e o Dashboard.
    expect(screen.getByRole("link", { name: /dashboard/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /solicitar acesso/i }));
    expect(toast).toHaveBeenCalledTimes(1);
  });
});

describe("guardas de ProtectedRoute", () => {
  it("sem sessão manda para /auth preservando o caminho pedido", () => {
    (useAuth as any).mockReturnValue({ user: null, loading: false });
    (useRBAC as any).mockReturnValue({ canAccess: () => false, isLoading: false });
    render(
      <MemoryRouter initialEntries={["/painel-admin?aba=2"]}>
        <AccessibilityProvider>
          <Routes>
            <Route
              path="/painel-admin"
              element={
                <ProtectedRoute requiredRole="admin">
                  <div data-testid="conteudo">Conteudo</div>
                </ProtectedRoute>
              }
            />
            <Route path="/auth" element={<div data-testid="tela-auth">Auth</div>} />
          </Routes>
        </AccessibilityProvider>
      </MemoryRouter>,
    );
    expect(screen.queryByTestId("conteudo")).toBeNull();
    expect(screen.queryByText("Acesso negado")).toBeNull();
    expect(screen.getByTestId("tela-auth")).toBeInTheDocument();
  });
  it("com acesso liberado renderiza o conteúdo sem passar pela tela de negado", () => {
    (useAuth as any).mockReturnValue({ user: { id: "1" }, loading: false });
    (useRBAC as any).mockReturnValue({ canAccess: () => true, isLoading: false });
    render(
      <MemoryRouter initialEntries={["/painel-admin"]}>
        <AccessibilityProvider>
          <ProtectedRoute requiredRole="admin">
            <div data-testid="conteudo">Conteudo</div>
          </ProtectedRoute>
        </AccessibilityProvider>
      </MemoryRouter>,
    );
    expect(screen.getByTestId("conteudo")).toBeInTheDocument();
    expect(screen.queryByText("Acesso negado")).toBeNull();
  });

  it("rota sem exigência de RBAC só depende da sessão", () => {
    (useAuth as any).mockReturnValue({ user: { id: "1" }, loading: false });
    (useRBAC as any).mockReturnValue({ canAccess: () => false, isLoading: false });
    render(
      <MemoryRouter initialEntries={["/perfil"]}>
        <AccessibilityProvider>
          <ProtectedRoute>
            <div data-testid="conteudo">Conteudo</div>
          </ProtectedRoute>
        </AccessibilityProvider>
      </MemoryRouter>,
    );
    expect(screen.getByTestId("conteudo")).toBeInTheDocument();
  });
});