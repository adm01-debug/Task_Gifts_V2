import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GlobalSearch } from "@/components/GlobalSearch";
import { saveSearchScope } from "@/components/search/searchUtils";

const navigate = vi.fn();

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
}));
vi.mock("@/hooks/useTrails", () => ({ usePublishedTrails: () => ({ data: [] }) }));
vi.mock("@/hooks/useQuests", () => ({ useQuests: () => ({ data: [] }) }));
vi.mock("@/hooks/useProfiles", () => ({ useProfiles: () => ({ data: [] }) }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u-leitor" } }) }));
vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ isAdmin: false, isManager: false, hasAnyRole: () => false }),
}));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/components/search/SearchFilters", () => ({ SearchFilters: () => null, getDifficultyColor: () => "" }));

beforeEach(() => {
  navigate.mockClear();
  localStorage.clear();
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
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

/**
 * Anexo A20: o escopo da busca nao chegava ao destino — abrir a lista de
 * trilhas pela busca mostrava TODAS as trilhas, ignorando o departamento que
 * a pessoa havia filtrado.
 */
describe("busca leva o escopo para a lista de trilhas (A20)", () => {
  it("com um departamento filtrado, a lista abre ja' com o filtro", async () => {
    saveSearchScope({ selectedDepartments: ["dep-1"], difficultyFilter: "all" }, "u-leitor");
    const user = userEvent.setup();
    renderizar();

    await user.click(screen.getByRole("button", { name: "Buscar" }));
    await user.click(await screen.findByRole("option", { name: /trilhas/i }));

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/trails?dep=dep-1"));
  });

  it("sem escopo, a lista abre limpa", async () => {
    const user = userEvent.setup();
    renderizar();

    await user.click(screen.getByRole("button", { name: "Buscar" }));
    await user.click(await screen.findByRole("option", { name: /trilhas/i }));

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/trails"));
  });
});
