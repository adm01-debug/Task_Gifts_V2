import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const markRead = vi.fn();
const remove = vi.fn();

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: "/feed", search: "", state: null, hash: "", key: "k" }),
}));

vi.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => ({
    notifications: [
      {
        id: "n-nova",
        user_id: "u1",
        type: "info",
        title: "Você ganhou 50 moedas",
        message: "Bônus de participação.",
        data: {},
        read: false,
        created_at: new Date().toISOString(),
      },
      {
        id: "n-lida",
        user_id: "u1",
        type: "info",
        title: "Missão concluída",
        message: "Bom trabalho.",
        data: {},
        read: true,
        created_at: new Date().toISOString(),
      },
    ],
    unreadCount: 1,
    isLoading: false,
    realtimeEnabled: false,
  }),
  useMarkAsRead: () => ({ mutate: markRead }),
  useMarkAllAsRead: () => ({ mutate: vi.fn() }),
  useDeleteNotification: () => ({ mutate: remove }),
  useClearAllNotifications: () => ({ mutate: vi.fn() }),
  useExclusaoAdiadaDeNotificacoes: () => ({
    agendar: vi.fn(),
    desfazer: vi.fn(),
    cancelar: vi.fn(),
  }),
}));

import { NotificationCenter } from "@/components/NotificationCenter";

beforeEach(() => {
  markRead.mockClear();
  remove.mockClear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

async function abrirPainel() {
  const user = userEvent.setup();
  const { container } = render(<NotificationCenter />);
  await user.click(screen.getByRole("button", { name: /Notifica/ }));
  await screen.findByText("Você ganhou 50 moedas");
  return { user, container };
}

describe("Central de notificações: lida/não lida sem depender de cor", () => {
  it("anuncia 'Não lida' no texto alternativo do item", async () => {
    await abrirPainel();
    const naoLida = screen.getByLabelText(/Não lida: Você ganhou 50 moedas/);
    expect(naoLida).toBeTruthy();
    expect(screen.queryByLabelText(/Não lida: Missão concluída/)).toBeNull();
  });

  it("tem marcador textual 'Nova' além da cor da barra", async () => {
    await abrirPainel();
    expect(screen.getAllByText("Nova")).toHaveLength(1);
  });

  it("ações ficam visíveis sem hover e com alvo de toque de 44px no mobile", async () => {
    await abrirPainel();
    const [excluir] = screen.getAllByRole("button", { name: /Excluir notifica/ });
    expect(excluir.parentElement?.className).toContain("opacity-100");
    expect(excluir.parentElement?.className).toContain("md:opacity-0");
    // E083 do PLANO-150: o piso de 44 px virou `pointer-coarse:h-11` dentro do
    // <Button size="icon">; a tela so precisa compactar no desktop.
    expect(excluir.className).toContain("md:h-8");
    expect(excluir.className).toContain("md:w-8");
    expect(excluir.className).toContain("pointer-coarse:h-11");
  });

  it("marcar como lida chama a mutação sem navegar", async () => {
    const { user } = await abrirPainel();
    await user.click(screen.getByRole("button", { name: /Marcar como lida/ }));
    expect(markRead).toHaveBeenCalledWith("n-nova");
  });
});