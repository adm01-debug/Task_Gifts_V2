import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

type Sessao = { user: { id: string } } | null;
type Listener = (evento: string, sessao: Sessao) => void;

const listeners: Listener[] = [];
let sessaoInicial: Sessao = { user: { id: "u1" } };

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: sessaoInicial } })),
      onAuthStateChange: vi.fn((cb: Listener) => {
        listeners.push(cb);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
    },
  },
}));

vi.mock("@/hooks/useDeviceDetection", () => ({
  useDeviceDetection: () => ({ registerDevice: vi.fn() }),
}));

vi.mock("@/components/GlobalMessageProvider", () => ({
  useGlobalMessage: () => ({ showMessage: vi.fn() }),
}));

vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

import { AuthProvider, useAuth } from "@/hooks/useAuth";

const CHAVE_PERFIL = ["profiles", "current"];

function montar() {
  const client = new QueryClient();
  client.setQueryData(CHAVE_PERFIL, { coins: 999 });
  localStorage.setItem("global-search-history", JSON.stringify([{ label: "Fulano" }]));
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, createElement(AuthProvider, null, children));
  const { result } = renderHook(() => useAuth(), { wrapper });
  return { client, result };
}

describe("AuthProvider: troca de conta limpa o cache", () => {
  beforeEach(() => {
    listeners.length = 0;
    sessaoInicial = { user: { id: "u1" } };
    localStorage.clear();
  });

  it("sair e entrar com outra conta nao deixa saldo nem historico do anterior", async () => {
    const { client, result } = montar();
    await waitFor(() => expect(result.current.user?.id).toBe("u1"));
    expect(client.getQueryData(CHAVE_PERFIL)).toEqual({ coins: 999 });

    act(() => listeners.forEach((cb) => cb("SIGNED_OUT", null)));
    act(() => listeners.forEach((cb) => cb("SIGNED_IN", { user: { id: "u2" } })));

    expect(client.getQueryData(CHAVE_PERFIL)).toBeUndefined();
    expect(localStorage.getItem("global-search-history")).toBeNull();
    await waitFor(() => expect(result.current.user?.id).toBe("u2"));
  });

  it("renovacao de token da mesma conta mantem o cache", async () => {
    const { client, result } = montar();
    await waitFor(() => expect(result.current.user?.id).toBe("u1"));

    act(() => listeners.forEach((cb) => cb("TOKEN_REFRESHED", { user: { id: "u1" } })));

    expect(client.getQueryData(CHAVE_PERFIL)).toEqual({ coins: 999 });
  });
});
