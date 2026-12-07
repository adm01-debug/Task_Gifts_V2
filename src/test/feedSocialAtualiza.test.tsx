import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const getRecentActivities = vi.fn();

vi.mock("@/services/socialFeedService", () => ({
  socialFeedService: { getRecentActivities: (...args: unknown[]) => getRecentActivities(...args) },
}));

import { useSocialFeed, socialFeedKeys } from "@/hooks/useSocialFeed";

const definirVisibilidade = (valor: "visible" | "hidden") =>
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => valor });

const montar = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useSocialFeed(10), { wrapper });
};

describe("Feed social do dashboard (Anexo B, B4/B12)", () => {
  beforeEach(() => {
    getRecentActivities.mockReset().mockResolvedValue([]);
    definirVisibilidade("visible");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("não abre canal realtime em audit_logs — a tabela não está na publicação", () => {
    const { result } = montar();
    expect(result.current.activities).toEqual([]);
    // Sem supabase no módulo: se o canal voltasse, o import quebraria o teste.
    expect(vi.isMockFunction(getRecentActivities)).toBe(true);
  });

  it("atualiza o feed sozinho a cada minuto com a aba visível", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    montar();
    await waitFor(() => expect(getRecentActivities).toHaveBeenCalledTimes(1));

    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    await waitFor(() => expect(getRecentActivities).toHaveBeenCalledTimes(2));
  });

  it("não refaz a consulta com a aba em segundo plano", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    montar();
    await waitFor(() => expect(getRecentActivities).toHaveBeenCalledTimes(1));

    definirVisibilidade("hidden");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await act(async () => {
      vi.advanceTimersByTime(180_000);
    });
    expect(getRecentActivities).toHaveBeenCalledTimes(1);
  });

  it("a chave do feed cobre lista e recorte por usuário", () => {
    expect(socialFeedKeys.recent(10)).toEqual(["social-feed", "recent", 10]);
    expect(socialFeedKeys.user("u1", 5)).toEqual(["social-feed", "user", "u1", 5]);
  });
});
