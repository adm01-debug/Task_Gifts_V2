import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

/**
 * Etapa 170 — o aviso de notificacao em tempo real tem acao "Ver" com o deep
 * link que resolveNotificationUrl calcula, agrupa rajadas do mesmo tipo e nao
 * aparece com a aba oculta.
 */
const navigate = vi.fn();
const toast = vi.fn();
let aoInserir: ((payload: { new: Record<string, unknown> }) => void) | null = null;
const porEvento = new Map<string, (payload: { new: Record<string, unknown> }) => void>();

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
}));
vi.mock("@/components/ui/sonner", () => ({ toast: (...args: unknown[]) => toast(...args) }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/services/notificationsService", () => ({
  notificationsService: {
    getAll: async () => [],
    getUnreadCount: async () => 0,
    markAsRead: vi.fn(async () => {}),
  },
}));
vi.mock("@/integrations/supabase/client", () => {
  const canal: Record<string, unknown> = {};
  canal.on = (evento: string, parametros: { event?: string; table?: string }, callback: typeof aoInserir) => {
    if (parametros?.table === "notifications" && callback) {
      porEvento.set(parametros.event ?? evento, callback);
      if (parametros.event === "INSERT") aoInserir = callback;
    }
    return canal;
  };
  canal.subscribe = () => canal;
  return { supabase: { channel: () => canal, removeChannel: () => {} } };
});

import { useNotifications } from "@/hooks/useNotifications";

const nova = (id: string, type: string, title: string, data: Record<string, unknown> = {}) => ({
  new: { id, user_id: "u1", type, title, message: "msg", data, read: false },
});

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return renderHook(() => useNotifications(), { wrapper });
}

beforeEach(() => {
  navigate.mockClear();
  toast.mockClear();
  aoInserir = null;
  Object.defineProperty(document, "hidden", { configurable: true, value: false });
});
afterEach(() => vi.restoreAllMocks());

describe("etapa 170 — toast de notificacao", () => {
  it("mostra acao 'Ver' e navega para o destino da notificacao", async () => {
    montar();
    await waitFor(() => expect(aoInserir).not.toBeNull());

    act(() => aoInserir!(nova("n1", "achievement", "Nova conquista")));

    expect(toast).toHaveBeenCalledTimes(1);
    const opcoes = toast.mock.calls[0][0];
    expect(opcoes.title).toBe("Nova conquista");
    expect(opcoes.action?.label).toBe("Ver");
    act(() => opcoes.action.onClick());
    expect(navigate).toHaveBeenCalledWith("/conquistas");
  });

  it("5 kudos em menos de 10s geram um aviso agregado", async () => {
    montar();
    await waitFor(() => expect(aoInserir).not.toBeNull());

    act(() => {
      for (let i = 0; i < 5; i++) aoInserir!(nova(`k${i}`, "kudos", "Você recebeu kudos"));
    });

    expect(toast).toHaveBeenCalledTimes(5);
    expect(toast.mock.calls[4][0].title).toBe("5 novos kudos");
  });

  it("nao mostra aviso com a aba oculta (o contador continua)", async () => {
    montar();
    await waitFor(() => expect(aoInserir).not.toBeNull());

    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    act(() => aoInserir!(nova("n2", "kudos", "Você recebeu kudos")));

    expect(toast).not.toHaveBeenCalled();
  });
});
