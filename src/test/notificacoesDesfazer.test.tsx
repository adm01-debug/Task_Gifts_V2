import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterAll, beforeAll, afterEach, describe, expect, it, vi } from "vitest";

const { limparTudo, buscar } = vi.hoisted(() => ({ limparTudo: vi.fn(), buscar: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { channel: () => ({ on: () => ({ subscribe: () => ({}) }) }), removeChannel: vi.fn() } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/components/ui/sonner", () => ({ toast: vi.fn() }));
vi.mock("@/lib/errorMessages", () => ({ showErrorToast: vi.fn() }));
vi.mock("@/services/notificationsService", () => ({
  notificationsService: {
    getAll: (...a: unknown[]) => buscar(...a),
    getUnreadCount: () => Promise.resolve(0),
    deleteAll: (...a: unknown[]) => limparTudo(...a),
  },
}));

import type { Notification } from "@/services/notificationsService";
import { TEMPO_DESFAZER_MS, notificationKeys, useExclusaoAdiadaDeNotificacoes } from "@/hooks/useNotifications";

beforeAll(() => {
  // O React Query usa setTimeout para retentativas: so o commit adiado fica no
  // controle do teste.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterAll(() => {
  vi.useRealTimers();
});

const agora = new Date().toISOString();
const lista = [
  { id: "n1", user_id: "u1", read: false, created_at: agora },
  { id: "n2", user_id: "u1", read: true, created_at: agora },
] as unknown as Notification[];

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(notificationKeys.list("u1"), lista);
  client.setQueryData(notificationKeys.count("u1"), 1);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => useExclusaoAdiadaDeNotificacoes(), { wrapper });
  return { client, hook };
}

describe("limpar todas as notificações", () => {
  it("some da tela na hora, mas o banco só é tocado depois do aviso", async () => {
    const { client, hook } = montar();
    const executar = vi.fn().mockResolvedValue(undefined);
    act(() => {
      hook.result.current.agendar("u1", lista, executar);
    });
    expect(client.getQueryData(notificationKeys.list("u1"))).toEqual([]);
    expect(executar).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(TEMPO_DESFAZER_MS - 1);
    });
    expect(executar).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(executar).toHaveBeenCalledTimes(1);
  });

  it("desfazer cancela o commit e a lista volta idêntica", async () => {
    const { client, hook } = montar();
    const executar = vi.fn().mockResolvedValue(undefined);
    act(() => {
      hook.result.current.agendar("u1", lista, executar);
    });
    act(() => {
      hook.result.current.desfazer();
    });
    expect(client.getQueryData(notificationKeys.list("u1"))).toEqual(lista);
    expect(client.getQueryData(notificationKeys.count("u1"))).toBe(1);
    await act(async () => {
      vi.advanceTimersByTime(TEMPO_DESFAZER_MS + 1000);
    });
    expect(executar).not.toHaveBeenCalled();
  });
});
