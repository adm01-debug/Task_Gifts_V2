import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ErrorState } from "@/components/ui/error-state";
import { aliasAntigo } from "@/lib/rotaSemelhante";

/**
 * Etapa 88 do PLANO-200-ETAPAS: um estado de erro so no app inteiro. Falha de
 * carregamento, 404, sem acesso, offline e tela quebrada usam o mesmo layout,
 * a mesma acao de tentar de novo e sempre um caminho de saida.
 */

vi.mock("@/hooks/useHaptics", () => {
  const haptics = { buttonPress: vi.fn(), trigger: vi.fn(), triggerHaptic: vi.fn() };
  return { ...haptics, useHapticFeedback: () => haptics, useHaptics: () => haptics };
});

const raiz = resolve(__dirname, "../..");
const ler = (caminho: string) => readFileSync(resolve(raiz, caminho), "utf8");

function montar(props: React.ComponentProps<typeof ErrorState>) {
  return render(
    <MemoryRouter>
      <ErrorState {...props} />
    </MemoryRouter>,
  );
}

describe("estado de erro unico", () => {
  it("mostra titulo, causa e as duas saidas", () => {
    const onRetry = vi.fn();
    montar({ title: "Falha ao carregar", description: "Sem resposta do servidor.", onRetry, homeTo: "/" });
    expect(screen.getByText("Falha ao carregar")).toBeTruthy();
    expect(screen.getByText("Sem resposta do servidor.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /tentar novamente/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: /ir para o início/i }).getAttribute("href")).toBe("/");
  });

  it("sem acesso nunca se disfarca de pagina inexistente", () => {
    montar({ variant: "forbidden", title: "Acesso negado", homeTo: undefined });
    const caixa = screen.getByTestId("error-state");
    expect(caixa.getAttribute("data-variant")).toBe("forbidden");
    expect(caixa).not.toHaveTextContent("/resgates");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("tela quebrada e anunciada como alerta, o resto como status", () => {
    const { unmount } = montar({ variant: "crash", title: "Algo deu errado" });
    expect(screen.getByRole("alert")).toBeTruthy();
    unmount();
    montar({ title: "Falha ao carregar", homeTo: undefined });
    expect(screen.getByRole("status")).toBeTruthy();
  });
});

describe("telas migradas para o estado unico", () => {
  // O portao E2E do CI procura /404|não encontrada|not found/ no corpo da pagina.
  it("o 404 diz 404 para quem chegou por um link antigo", () => {
    const pagina = ler("src/pages/NotFound.tsx");
    expect(pagina).toMatch(/title="Pagina nao encontrada \(404\)"/);
  });

  it("os limites de erro e as negativas usam ErrorState", () => {
    for (const caminho of [
      "src/components/ErrorBoundary.tsx",
      "src/components/GlobalErrorBoundary.tsx",
      "src/components/SectionErrorBoundary.tsx",
      "src/components/rbac/ProtectedRoute.tsx",
      "src/components/IpAccessGuard.tsx",
      "src/pages/NotFound.tsx",
    ]) {
      expect(ler(caminho), caminho).toMatch(/<ErrorState/);
    }
  });

  it("endereco antigo com casa fixa nao vira 404", () => {
    expect(aliasAntigo("/loja-admin")).toBe("/loja/admin");
    expect(aliasAntigo("/resgates/")).toBe("/loja");
    expect(aliasAntigo("/loja/admin")).toBeNull();
    expect(aliasAntigo("/pagina-que-nunca-existiu")).toBeNull();
  });

  it("o aviso de offline aparece uma vez so", () => {
    const app = ler("src/App.tsx");
    expect(app.match(/<OfflineIndicator \/>/g)?.length).toBe(1);
    expect(ler("src/components/mobile/NetworkStatusBar.tsx")).not.toMatch(/Sem conexão/);
  });
});
