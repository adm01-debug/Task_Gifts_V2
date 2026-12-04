import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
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
