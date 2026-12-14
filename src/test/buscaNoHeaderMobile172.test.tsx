import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Etapa 172: a lupa tem de morar na barra superior do celular, e a busca nao
// pode consultar dados antes de abrir.
const argumentosDeDepartamentos = vi.fn();
const argumentosDaLoja = vi.fn();

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("@/components/MobileDrawer", () => ({ MobileDrawer: () => null }));
vi.mock("@/components/NotificationCenter", () => ({
  NotificationCenter: ({ trigger }: { trigger: React.ReactNode }) => <>{trigger}</>,
  BolinhaDeNaoLidas: () => null,
  ContagemDeNaoLidas: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u-1" } }) }));
vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ isAdmin: false, isManager: false, hasAnyRole: () => false }),
}));
vi.mock("@/hooks/useTrails", () => ({ usePublishedTrails: (o?: { enabled?: boolean }) => ({ data: [], __o: o }) }));
vi.mock("@/hooks/useQuests", () => ({ useQuests: () => ({ data: [] }) }));
vi.mock("@/hooks/useProfiles", () => ({ useProfiles: () => ({ data: [] }) }));
vi.mock("@/hooks/useDepartments", () => ({
  useDepartments: (o?: { enabled?: boolean }) => {
    argumentosDeDepartamentos(o);
    return { data: [] };
  },
}));
vi.mock("@/hooks/useShop", () => ({
  useShopRewards: (o?: { enabled?: boolean }) => {
    argumentosDaLoja(o);
    return { data: [] };
  },
}));
vi.mock("@/components/search/SearchFilters", () => ({
  SearchFilters: () => null,
  getDifficultyColor: () => "",
}));

beforeEach(() => {
  argumentosDeDepartamentos.mockClear();
  argumentosDaLoja.mockClear();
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

async function renderizar() {
  const { MobileHeader } = await import("@/components/MobileHeader");
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter initialEntries={["/profile"]}>
        <MobileHeader title="Meu perfil" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("busca na barra superior do celular (etapa 172)", () => {
  it("mostra a lupa de 44px ao lado do sino e abre a busca", async () => {
    await renderizar();

    const lupa = screen.getByRole("button", { name: /abrir busca/i });
    expect(lupa.className).toContain("size-11");

    await userEvent.setup().click(lupa);
    expect(await screen.findByPlaceholderText(/buscar trilhas/i)).toBeInTheDocument();
  });

  it("nao consulta trilhas, departamentos nem loja antes de abrir", async () => {
    await renderizar();

    expect(argumentosDeDepartamentos).toHaveBeenCalledWith({ enabled: false });
    expect(argumentosDaLoja).toHaveBeenCalledWith({ enabled: false });

    await userEvent.setup().click(screen.getByRole("button", { name: /abrir busca/i }));

    expect(argumentosDeDepartamentos).toHaveBeenLastCalledWith({ enabled: true });
    expect(argumentosDaLoja).toHaveBeenLastCalledWith({ enabled: true });
  });
});
