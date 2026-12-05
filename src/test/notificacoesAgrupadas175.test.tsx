import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { agruparNotificacoes, baldeDe } from "@/components/notifications/agruparNotificacoes";

/**
 * Etapa 175: lista de notificacoes com abas Todas/Nao lidas, cabecalhos por
 * idade ("Hoje", "Ontem"...), itens seguidos iguais colapsados e limpeza com
 * confirmacao.
 */

let celular = true;
let lista: unknown[] = [];
const navigate = vi.fn();

function aviso(id: string, over: Record<string, unknown> = {}) {
  return {
    id,
    user_id: "u1",
    type: "kudos",
    title: "Você recebeu um kudos",
    message: "Mandaram kudos para você.",
    data: {},
    read: false,
    created_at: new Date().toISOString(),
    ...over,
  };
}

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => celular }));
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
  useLocation: () => ({ pathname: "/", search: "", state: null, hash: "", key: "k" }),
}));
vi.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => ({
    notifications: lista,
    unreadCount: (lista as { read: boolean }[]).filter((n) => !n.read).length,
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

import { NotificationCenter } from "@/components/NotificationCenter";
import { ListaDeNotificacoes } from "@/components/notifications/ListaDeNotificacoes";

beforeEach(() => {
  celular = true;
  lista = [];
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

describe("agrupamento de notificações (etapa 175)", () => {
  const agora = new Date("2026-12-05T12:00:00Z");

  it("separa Hoje, Ontem, Esta semana e Mais antigas", () => {
    expect(baldeDe("2026-12-05T08:00:00Z", agora)).toBe("hoje");
    expect(baldeDe("2026-12-04T08:00:00Z", agora)).toBe("ontem");
    expect(baldeDe("2026-12-01T08:00:00Z", agora)).toBe("semana");
    expect(baldeDe("2026-11-01T08:00:00Z", agora)).toBe("antigas");
  });

  it("colapsa itens seguidos do mesmo tipo e título", () => {
    const grupos = agruparNotificacoes(
      [
        aviso("a", { created_at: "2026-12-05T09:00:00Z" }),
        aviso("b", { created_at: "2026-12-05T08:00:00Z" }),
        aviso("c", { created_at: "2026-12-05T07:00:00Z", title: "Outro aviso" }),
      ],
      agora,
    );
    expect(grupos).toHaveLength(1);
    expect(grupos[0].rotulo).toBe("Hoje");
    expect(grupos[0].itens).toHaveLength(2);
    expect(grupos[0].itens[0].excedentes).toBe(1);
    expect(grupos[0].itens[1].principal.title).toBe("Outro aviso");
  });
});

describe("painel e lista de notificações (etapa 175)", () => {
  it("no celular o sino abre a folha com o link Ver todas", async () => {
    lista = [aviso("n1")];
    const user = userEvent.setup();
    render(<NotificationCenter />);
    await user.click(screen.getByRole("button", { name: /Notificações/ }));
    await user.click(await screen.findByRole("button", { name: "Ver todas" }));
    expect(navigate).toHaveBeenCalledWith("/notificacoes", expect.anything());
  });

  it("a página tem abas Todas/Não lidas e esconde as lidas no filtro", async () => {
    lista = [aviso("n1"), aviso("n2", { read: true, title: "Já lida", type: "quest" })];
    const user = userEvent.setup();
    render(
      <ListaDeNotificacoes onMarkRead={vi.fn()} onDelete={vi.fn()} onNavigate={vi.fn()} />,
    );
    expect(screen.getByRole("tab", { name: "Todas (2)" })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Não lidas (1)" }));
    const lista2 = screen.getByRole("tablist").parentElement!.parentElement!;
    await waitFor(() => expect(within(lista2).queryByText("Já lida")).toBeNull());
    expect(within(lista2).getByText("Você recebeu um kudos")).toBeInTheDocument();
  });

  it("limpar tudo pede confirmação e não apaga no primeiro clique", async () => {
    lista = [aviso("n1")];
    const user = userEvent.setup();
    render(<NotificationCenter />);
    await user.click(screen.getByRole("button", { name: /Notificações/ }));
    await user.click(await screen.findByRole("button", { name: /Limpar todas/ }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByText(/Não dá para desfazer/)).toBeInTheDocument();
  });
});
