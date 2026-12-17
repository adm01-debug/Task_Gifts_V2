import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

/**
 * Anexo A16: o selo do aplicativo (navigator.setAppBadge) precisa acompanhar o
 * contador de nao lidas - aparecer com numero, limitar no teto do icone e
 * limpar quando nao ha nada pendente. Sem isso o usuario so descobre notificacao
 * abrindo o app.
 */

const estado = { user: { id: "user-1" } as { id: string } | null };
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: estado.user }) }));

let naoLidas = 0;
const getUnreadCount = vi.fn(async (..._args: unknown[]) => naoLidas);
vi.mock("@/services/notificationsService", () => ({
  notificationsService: { getUnreadCount: (id: string) => getUnreadCount(id) },
}));

import { LIMITE_DO_BADGE, useBadgeNaoLidas } from "@/hooks/useBadgeNaoLidas";

const setAppBadge = vi.fn(async () => {});
const clearAppBadge = vi.fn(async () => {});

function wrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe("useBadgeNaoLidas", () => {
  beforeEach(() => {
    estado.user = { id: "user-1" };
    naoLidas = 0;
    getUnreadCount.mockClear();
    setAppBadge.mockClear();
    clearAppBadge.mockClear();
    Object.defineProperty(navigator, "setAppBadge", { value: setAppBadge, configurable: true });
    Object.defineProperty(navigator, "clearAppBadge", { value: clearAppBadge, configurable: true });
  });

  it("mostra o numero de nao lidas no selo do app", async () => {
    naoLidas = 3;
    const hook = renderHook(() => useBadgeNaoLidas(), {
      wrapper: wrapper(new QueryClient({ defaultOptions: { queries: { retry: false } } })),
    });

    await waitFor(() => expect(setAppBadge).toHaveBeenCalledWith(3));
    expect(clearAppBadge).not.toHaveBeenCalled();
    expect(hook.result.current).toBe(3);
  });

  it("limita o selo no teto do icone", async () => {
    naoLidas = 250;
    renderHook(() => useBadgeNaoLidas(), {
      wrapper: wrapper(new QueryClient({ defaultOptions: { queries: { retry: false } } })),
    });

    await waitFor(() => expect(setAppBadge).toHaveBeenCalledWith(LIMITE_DO_BADGE));
  });

  it("limpa o selo quando nao ha nada pendente", async () => {
    naoLidas = 0;
    renderHook(() => useBadgeNaoLidas(), {
      wrapper: wrapper(new QueryClient({ defaultOptions: { queries: { retry: false } } })),
    });

    await waitFor(() => expect(clearAppBadge).toHaveBeenCalled());
    expect(setAppBadge).not.toHaveBeenCalled();
  });

  it("nao consulta o banco sem usuario logado", async () => {
    estado.user = null;
    renderHook(() => useBadgeNaoLidas(), {
      wrapper: wrapper(new QueryClient({ defaultOptions: { queries: { retry: false } } })),
    });

    await waitFor(() => expect(clearAppBadge).toHaveBeenCalled());
    expect(getUnreadCount).not.toHaveBeenCalled();
  });
});
