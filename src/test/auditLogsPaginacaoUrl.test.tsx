import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import AuditLogs from "@/pages/AuditLogs";

/**
 * Etapa 42: a pagina da Auditoria vive em `?page=N`, sobrevive ao F5 e ao
 * Voltar, e mudar o filtro volta para a primeira pagina.
 */

const totalLogs = 70;

function montar(caminho: string) {
  const router = createMemoryRouter(
    [
      { path: "/audit", element: <AuditLogs /> },
      { path: "*", element: <div /> },
    ],
    { initialEntries: [caminho] },
  );
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={cliente}>
      <AccessibilityProvider>
        <RouterProvider router={router} />
      </AccessibilityProvider>
    </QueryClientProvider>,
  );
  return router;
}

vi.mock("@/hooks/useAudit", () => ({
  // A pagina so usa o intervalo quando a URL traz `de` e `ate`; estes testes
  // navegam sem data, entao o hook de periodo fica vazio.
  useAuditLogsByDateRangeComAtualizacao: () => ({ isLoading: false, data: [], atualizando: false }),
  // Estes testes navegam sem `acao` na URL, entao a consulta por acao fica
  // desligada e devolve vazio.
  useAuditLogsByActionComAtualizacao: () => ({ isLoading: false, data: [], atualizando: false }),
  useRecentAuditLogsComAtualizacao: () => ({
    isLoading: false,
    data: Array.from({ length: totalLogs }, (_, i) => ({
      id: `log-${i}`,
      created_at: new Date(2026, 0, 1, 12, 0, i).toISOString(),
      user_id: "u1",
      action: "user_login",
      entity_type: "auth",
      entity_id: `entidade-${i}`,
      metadata: {},
    })),
  }),
}));

vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: [{ id: "u1", display_name: "Ana" }] }),
}));

vi.mock("@/components/filters/SavedFiltersBar", () => ({
  SavedFiltersBar: () => <div data-testid="filtros-salvos" />,
}));

describe("Auditoria com paginacao na URL", () => {
  it("abre direto na pagina pedida e mostra o intervalo", () => {
    montar("/audit?page=2");

    expect(screen.getByText("Página 2 de 3")).toBeInTheDocument();
    // Pagina 2: registros 26 a 50.
    expect(screen.getByText("Exibindo 26-50 de 70")).toBeInTheDocument();
    expect(screen.getByText("entidade-25")).toBeInTheDocument();
  });

  it("link Proxima aponta para ?page= e troca de pagina sem empilhar historico", () => {
    const router = montar("/audit");
    expect(screen.getByText("Página 1 de 3")).toBeInTheDocument();

    const proxima = screen.getByRole("link", { name: /Próxima página/i });
    // <a> de verdade: abre em nova aba com a URL da pagina.
    expect(proxima).toHaveAttribute("href", "/audit?page=2");

    fireEvent.click(proxima);

    expect(router.state.location.search).toBe("?page=2");
    expect(screen.getByText("Página 2 de 3")).toBeInTheDocument();

    // Troca de pagina usa replace: o Voltar sai da lista, nao volta para a pagina 2.
    fireEvent.click(screen.getByRole("link", { name: /Página anterior/i }));
    expect(router.state.location.search).toBe("");
  });

  it("pagina acima do total cai na ultima", () => {
    const router = montar("/audit?page=99");
    expect(screen.getByText("Página 3 de 3")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?page=3");
  });

  it("mudar o filtro volta para a primeira pagina", () => {
    const router = montar("/audit?page=3&acao=user_login");
    const busca = screen.getByPlaceholderText(/buscar/i);
    fireEvent.change(busca, { target: { value: "Ana" } });

    expect(router.state.location.search).not.toContain("page=");
    expect(router.state.location.search).toContain("acao=user_login");
  });

  it("sem resultados nao mostra paginacao", () => {
    montar("/audit?q=ninguem-acha-isso");
    expect(screen.queryByText(/Página \d+ de/)).toBeNull();
    expect(screen.getByText(/Nenhum registro com esses filtros/i)).toBeInTheDocument();
  });
});
