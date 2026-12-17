import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

// O cmdk usa scrollIntoView, ausente no jsdom.
Element.prototype.scrollIntoView = vi.fn();
import { MemoryRouter } from "react-router-dom";
import { lerEscopo, destinosVisiveis, acoesVisiveis } from "@/components/search/destinosDaBusca";
import { act } from "@testing-library/react";

const navegar = vi.fn();

vi.mock("react-router-dom", async () => {
  const real = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...real, useNavigate: () => navegar };
});

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1", email: "ana@empresa.com" } }),
}));

vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ isAdmin: false, isManager: false, hasAnyRole: () => false }),
}));

vi.mock("@/hooks/useTrails", () => ({
  usePublishedTrails: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("@/hooks/useQuests", () => ({ useQuests: () => ({ data: [] }) }));
vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/hooks/useShop", () => ({
  useShopRewards: () => ({
    data: [{ id: "r-1", name: "Fone Bluetooth", description: "Sem fio", price_coins: 150, category: "eletronicos", is_active: true }],
  }),
}));

import { GlobalSearch } from "@/components/GlobalSearch";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

function renderizar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter>
        <GlobalSearch trigger={<button type="button">Buscar</button>} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function buscar(texto: string) {
  const user = userEvent.setup();
  renderizar();
  await user.click(screen.getByRole("button", { name: "Buscar" }));
  await user.type(await screen.findByPlaceholderText(/buscar/i), texto);
  return user;
}

describe("etapa 173 — escopo da busca", () => {
  beforeEach(() => {
    navegar.mockClear();
    localStorage.clear();
  });

  it("le os prefixos sem apagar o termo", () => {
    expect(lerEscopo(">ponto")).toEqual({ escopo: "acoes", termo: "ponto" });
    expect(lerEscopo("@ana")).toEqual({ escopo: "pessoas", termo: "ana" });
    expect(lerEscopo("#onboarding")).toEqual({ escopo: "trilhas", termo: "onboarding" });
    expect(lerEscopo("$fone")).toEqual({ escopo: "loja", termo: "fone" });
    expect(lerEscopo("relatorio")).toEqual({ escopo: "tudo", termo: "relatorio" });
  });

  it("colaborador nao ve telas de admin nem acoes de gestor", () => {
    const papeis = { isAdmin: false, isManager: false };
    const rotas = destinosVisiveis(papeis).map((d) => d.route);
    expect(rotas).not.toContain("/admin");
    expect(rotas).not.toContain("/audit");
    expect(rotas).toContain("/ponto");
    expect(acoesVisiveis(papeis).map((a) => a.id)).not.toContain("acao-loja-admin");
  });

  it("admin ve telas /admin e acoes de admin", () => {
    const papeis = { isAdmin: true, isManager: true };
    const rotas = destinosVisiveis(papeis).map((d) => d.route);
    expect(rotas).toContain("/admin");
    expect(rotas).toContain("/audit");
    expect(acoesVisiveis(papeis).map((a) => a.id)).toContain("acao-loja-admin");
  });

  it("buscar 'ponto' retorna a tela Ponto e a acao Bater ponto", async () => {
    await buscar("ponto");
    expect(await screen.findByText("Telas", {}, { timeout: 2000 })).toBeInTheDocument();
    expect(await screen.findByText("Ações", {}, { timeout: 2000 })).toBeInTheDocument();
    expect(await screen.findByText("Bater ponto", {}, { timeout: 2000 })).toBeInTheDocument();
  });

  it("buscar 'fone' acha a recompensa da loja e abre o item", async () => {
    await buscar("fone");
    // O cmdk re-renderiza a lista quando as consultas da busca terminam. Um
    // click com pointer events (userEvent) pode cair num no ja substituido
    // entre o pointerdown e o click, e o handler nao dispara: era a origem da
    // falha intermitente da CI. fireEvent.click e sincrono e borbulha do texto
    // para o CommandItem no mesmo tick; o waitFor cobre o navigate agendado
    // pelo useViewTransition quando existe View Transition.
    fireEvent.click(await screen.findByText("Fone Bluetooth", {}, { timeout: 2000 }));
    await waitFor(() => expect(navegar).toHaveBeenCalledWith("/loja?reward=r-1"));
  });
});