import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GlobalSearch } from "@/components/GlobalSearch";

const navigate = vi.fn();

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
}));

vi.mock("@/hooks/useTrails", () => ({ usePublishedTrails: () => ({ data: [] }) }));
vi.mock("@/hooks/useQuests", () => ({
  useQuests: () => ({ data: [{ id: "q1", title: "Seguranca no trabalho", description: "", difficulty: "easy" }] }),
}));
vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: [{ id: "u-marina", display_name: "Marina", email: "marina@empresa.com" }] }),
}));
// O historico de busca passou a ser por pessoa (etapa 168).
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u-leitor" } }) }));
// O caso de quest so' aparece para gestor (etapa 179).
vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ isAdmin: true, isManager: true, hasAnyRole: () => true }),
}));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/components/search/SearchFilters", () => ({
  SearchFilters: () => null,
  getDifficultyColor: () => "",
}));

beforeEach(() => {
  navigate.mockClear();
  localStorage.clear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  // O cmdk usa scrollIntoView, ausente no jsdom.
  Element.prototype.scrollIntoView = vi.fn();
});

function renderizar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <GlobalSearch trigger={<button type="button">Buscar</button>} />
    </QueryClientProvider>,
  );
}

async function buscar(texto: string) {
  const user = userEvent.setup();
  renderizar();
  await user.click(screen.getByRole("button", { name: "Buscar" }));
  if (texto) await user.type(await screen.findByPlaceholderText(/buscar/i), texto);
  return user;
}

describe("busca global leva ao resultado certo", () => {
  it("usuario encontrado abre o perfil DELE, nao o de quem busca", async () => {
    const user = await buscar("Marina");
    await user.click(await screen.findByText("Marina", {}, { timeout: 2000 }));
    expect(navigate).toHaveBeenCalledWith("/profile?user=u-marina");
  });

  // O painel filtra pelo texto JA debounced (300 ms, GlobalSearch.tsx:54) e o
  // cmdk some com a lista enquanto a busca esta ativa. Sem esperar a lista
  // voltar, o clique as vezes cai num no' que nao tem handler — foi assim que
  // este caso ficou vermelho na CI com a suite inteira.
  it("quest abre o painel com a quest escolhida", async () => {
    const user = await buscar("Seguranca");
    const item = await screen.findByText("Seguranca no trabalho", {}, { timeout: 2000 });
    await waitFor(() => expect(item.closest("[cmdk-item]")).not.toBeNull(), { timeout: 2000 });
    await user.click(item);
    expect(navigate).toHaveBeenCalledWith("/manager?quest=q1");
  });

  // Etapa 57: os atalhos iam para /shop e /achievements, rotas que nao existem
  // em App.tsx, e caiam no NotFound.
  it.each([
    ["Loja", "/loja"],
    ["Conquistas", "/conquistas"],
  ])("atalho %s leva para %s", async (rotulo, rota) => {
    const user = await buscar("");
    await user.click((await screen.findAllByText(rotulo, {}, { timeout: 2000 }))[0]);
    expect(navigate).toHaveBeenCalledWith(rota);
  });

  // Historico gravado antes da etapa 57: o atalho usava o id "shop" e a tela
  // salvava a propria rota "/shop"; nenhuma das duas existe mais.
  it.each([["shop"], ["/shop"]])("historico com id %s volta para /loja", async (id) => {
    localStorage.setItem(
      "global-search-history:hist-usuario:u-leitor",
      JSON.stringify([{ id, type: "action", label: "Historico loja", icon: "L" }]),
    );
    const user = await buscar("");
    await user.click(await screen.findByText("Historico loja", {}, { timeout: 2000 }));
    expect(navigate).toHaveBeenCalledWith("/loja");
  });
});