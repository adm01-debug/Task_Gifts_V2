import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { GlobalSearch } from "@/components/GlobalSearch";

vi.mock("@/hooks/useTrails", () => ({ usePublishedTrails: () => ({ data: [] }) }));
vi.mock("@/hooks/useQuests", () => ({ useQuests: () => ({ data: [] }) }));
vi.mock("@/hooks/useProfiles", () => ({ useProfiles: () => ({ data: [] }) }));
// O historico de busca passou a ser por pessoa (etapa 168).
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u-leitor" } }) }));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/components/search/SearchFilters", () => ({
  SearchFilters: () => null,
  getDifficultyColor: () => "",
}));

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
});

const renderBusca = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <GlobalSearch />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("atalho de busca", () => {
  it("Ctrl+K nao abre a busca global (o atalho tem um unico dono)", async () => {
    const usuario = userEvent.setup();
    const { container } = renderBusca();

    await usuario.keyboard("{Control>}k{/Control}");

    // Sem o segundo dono do atalho, nenhum dialogo de busca abre por aqui.
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(container.querySelector("[role='dialog']")).toBeNull();
  });

  it("o botao de busca do cabecalho continua alcancavel por teclado", async () => {
    const usuario = userEvent.setup();
    renderBusca();

    const gatilho = screen.getByRole("button", { name: /abrir busca/i });
    gatilho.focus();
    expect(document.activeElement).toBe(gatilho);

    await usuario.keyboard("{Enter}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
