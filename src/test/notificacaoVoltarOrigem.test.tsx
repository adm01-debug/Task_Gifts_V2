import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import { NotificationCenter } from "@/components/NotificationCenter";

const navigate = vi.fn();
const markRead = vi.fn();

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
  // Sino aberto no Feed com um filtro ativo.
  useLocation: () => ({ pathname: "/feed", search: "?filtro=equipe", state: null, hash: "", key: "k" }),
}));

vi.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => ({
    notifications: [
      {
        id: "n-loja",
        user_id: "u1",
        type: "achievement",
        title: "Novo resgate aprovado",
        message: "Seu resgate foi aprovado.",
        data: { purchase_id: "p1" },
        read: false,
        created_at: new Date().toISOString(),
      },
    ],
    unreadCount: 1,
    isLoading: false,
    realtimeEnabled: false,
  }),
  useMarkAsRead: () => ({ mutate: markRead }),
  useMarkAllAsRead: () => ({ mutate: vi.fn() }),
  useDeleteNotification: () => ({ mutate: vi.fn() }),
  useClearAllNotifications: () => ({ mutate: vi.fn() }),
  useExclusaoAdiadaDeNotificacoes: () => ({
    agendar: vi.fn(),
    desfazer: vi.fn(),
    cancelar: vi.fn(),
  }),
}));

beforeEach(() => {
  navigate.mockClear();
  markRead.mockClear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

describe("notificacao abre o destino com a origem registrada", () => {
  it("navega para a loja guardando backTo da tela do sino", async () => {
    const user = userEvent.setup();
    render(<NotificationCenter />);
    await user.click(screen.getByRole("button", { name: /Notifica/ }));
    await user.click(screen.getByText("Novo resgate aprovado"));

    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith("/loja", {
        state: { backTo: "/feed?filtro=equipe" },
      }),
    );
    // So' marca como lida depois de navegar.
    expect(markRead).toHaveBeenCalledWith("n-loja");
  });
});
