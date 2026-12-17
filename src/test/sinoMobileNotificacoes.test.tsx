import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

/**
 * Etapa 147: o sino do celular abre a lista de notificacoes (antes navegava
 * para /profile com uma bolinha fixa) e a bolinha segue o numero real.
 */

const navigate = vi.fn();
let naoLidas = 0;

vi.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => ({
    notifications:
      naoLidas > 0
        ? [
            {
              id: "n-1",
              user_id: "u1",
              type: "kudos",
              title: "Você recebeu um kudos",
              message: "Time de vendas",
              data: {},
              read: false,
              created_at: new Date().toISOString(),
            },
          ]
        : [],
    unreadCount: naoLidas,
    isLoading: false,
    realtimeEnabled: false,
  }),
  useMarkAsRead: () => ({ mutate: vi.fn() }),
  useMarkAllAsRead: () => ({ mutate: vi.fn() }),
  useDeleteNotification: () => ({ mutate: vi.fn() }),
  useClearAllNotifications: () => ({ mutate: vi.fn() }),
  useExclusaoAdiadaDeNotificacoes: () => ({
    agendar: vi.fn(),
    desfazer: vi.fn(),
    cancelar: vi.fn(),
  }),
}));

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
  useLocation: () => ({ pathname: "/loja", search: "", state: null, hash: "", key: "k" }),
  Route: (await importOriginal<typeof import("react-router-dom")>()).Route,
  Routes: (await importOriginal<typeof import("react-router-dom")>()).Routes,
}));

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ signOut: vi.fn(), user: { id: "u1", email: "a@b.com" } }),
}));
vi.mock("@/components/MobileDrawer", () => ({ MobileDrawer: () => null }));
// Etapa 172: a barra superior tambem tem a lupa da busca; aqui o teste e do sino.
vi.mock("@/components/GlobalSearch", () => ({ GlobalSearch: () => null }));

import { MobileHeader } from "@/components/MobileHeader";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import {
  BolinhaDeNaoLidas,
  ContagemDeNaoLidas,
  NotificationCenter,
} from "@/components/NotificationCenter";

function montarCabecalho() {
  return render(
    <MemoryRouter>
      <AccessibilityProvider>
        <Routes>
          <Route path="*" element={<MobileHeader title="Loja" />} />
        </Routes>
      </AccessibilityProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  navigate.mockClear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

describe("Sino do celular (etapa 147)", () => {
  it("abre a lista de notificacoes em vez de ir para o perfil", async () => {
    naoLidas = 2;
    const user = userEvent.setup();
    montarCabecalho();
    await waitFor(() => expect(screen.getByTestId("sino-contagem")).toHaveTextContent("2"));

    const sino = screen.getByRole("button", { name: "Notificações (2 não lidas)" });
    await user.click(sino);

    expect(navigate).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText("Você recebeu um kudos")).toBeInTheDocument());
    expect(screen.getByTestId("sino-contagem")).toHaveTextContent("2");
  });

  it("sem nao lidas nao mostra bolinha nem conta no nome", () => {
    naoLidas = 0;
    montarCabecalho();
    expect(screen.getByRole("button", { name: "Notificações" })).toBeInTheDocument();
    expect(screen.queryByTestId("sino-contagem")).toBeNull();
  });

  it("bolinha so existe com nao lidas e corta em 9+", () => {
    naoLidas = 0;
    const { unmount } = render(
      <ContagemDeNaoLidas>
        <BolinhaDeNaoLidas />
      </ContagemDeNaoLidas>,
    );
    expect(screen.queryByTestId("sino-contagem")).toBeNull();
    unmount();

    naoLidas = 12;
    render(
      <ContagemDeNaoLidas>
        <BolinhaDeNaoLidas />
      </ContagemDeNaoLidas>,
    );
    expect(screen.getByTestId("sino-contagem")).toHaveTextContent("9+");
  });

  it("o painel do desktop continua abrindo pelo sino padrao", async () => {
    naoLidas = 1;
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <NotificationCenter />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: "Notificações (1 não lidas)" }));
    await waitFor(() => expect(screen.getByText("Você recebeu um kudos")).toBeInTheDocument());
  });
});
