import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

Element.prototype.scrollIntoView = vi.fn();
import { MemoryRouter } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const navegar = vi.fn();
vi.mock("react-router-dom", async () => {
  const real = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...real, useNavigate: () => navegar };
});

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1", email: "ana@empresa.com" } }),
}));

const papeis = { isAdmin: false, isManager: false, hasAnyRole: (r: string[]) => r.includes("admin") };

vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ ...papeis, hasAnyRole: (r: string[]) => papeis.isAdmin || (papeis.isManager && r.includes("manager")) || (r.includes("colaborador")) }),
}));

vi.mock("@/hooks/useTrails", () => ({
  usePublishedTrails: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("@/hooks/useQuests", () => ({
  useQuests: () => ({
    data: [{ id: "q-9", title: "Missao onboarding", description: "Concluir trilha", status: "active" }],
  }),
}));
vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/hooks/useShop", () => ({ useShopRewards: () => ({ data: [] }) }));

import { GlobalSearch } from "@/components/GlobalSearch";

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

async function abrir(texto: string) {
  const user = userEvent.setup();
  renderizar();
  await user.click(screen.getByRole("button", { name: "Buscar" }));
  const campo = await screen.findByPlaceholderText(/buscar/i);
  await user.type(campo, texto);
  return user;
}

describe("etapa 179 — busca respeita o papel", () => {
  beforeEach(() => {
    navegar.mockClear();
    localStorage.clear();
    papeis.isAdmin = false;
    papeis.isManager = false;
  });

  it("colaborador nao recebe resultado de quest", async () => {
    await abrir("missao");
    await new Promise((r) => setTimeout(r, 400));
    expect(screen.queryByText("Missao onboarding")).not.toBeInTheDocument();
  });

  it("gestor recebe resultado de quest e vai para o painel", async () => {
    papeis.isManager = true;
    const user = await abrir("missao");
    // O debounce da busca e' 300ms: antes dele a lista ainda e' a do termo vazio
    // e o clique caia num no' que o filtro trocava no meio (falhou 1x na CI).
    await new Promise((r) => setTimeout(r, 400));
    // Por texto do item: com o termo assentado o destaque quebra o titulo em
    // varios nos, entao nem findByText nem o nome acessivel casam o titulo.
    const item = await waitFor(
      () => {
        const achado = screen.getAllByRole("option").find((o) => o.textContent?.includes("Missao onboarding"));
        if (!achado) throw new Error("resultado de quest ainda nao apareceu");
        return achado;
      },
      { timeout: 3000 },
    );
    await user.click(item);
    expect(navegar).toHaveBeenCalledWith("/manager?quest=q-9");
  });

  it("colaborador nunca e levado a /manager", async () => {
    await abrir("missao");
    await new Promise((r) => setTimeout(r, 400));
    expect(navegar).not.toHaveBeenCalledWith(expect.stringContaining("/manager"));
  });
});
