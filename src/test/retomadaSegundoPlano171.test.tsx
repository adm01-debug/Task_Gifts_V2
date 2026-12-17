import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { MINIMO_OCULTO_MS, DEBOUNCE_MS } from "@/hooks/useRetomadaDoSegundoPlano";

/**
 * Etapa 171 — celular bloqueado / PWA em segundo plano derruba o WebSocket e
 * deixa o contador do sino e o saldo velhos. Ao voltar, refazemos o essencial.
 */
let oculto = false;
const ouvintes = new Set<() => void>();

Object.defineProperty(document, "hidden", { configurable: true, get: () => oculto });

import { useRetomadaDoSegundoPlano } from "@/hooks/useRetomadaDoSegundoPlano";

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidar = vi.spyOn(qc, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  renderHook(() => useRetomadaDoSegundoPlano(), { wrapper });
  return invalidar;
}

function mudarVisibilidade() {
  act(() => ouvintes.forEach((fn) => fn()));
}

beforeEach(() => {
  oculto = false;
  ouvintes.clear();
  vi.useFakeTimers();
  const original = document.addEventListener.bind(document);
  vi.spyOn(document, "addEventListener").mockImplementation((tipo, fn, opts) => {
    if (tipo === "visibilitychange") ouvintes.add(fn as () => void);
    return original(tipo, fn as EventListener, opts);
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  oculto = false;
});

describe("etapa 171 — retomada do segundo plano", () => {
  it("volta visivel apos 2 minutos e refaz notificacoes, perfil e loja", async () => {
    const invalidar = montar();

    oculto = true;
    mudarVisibilidade();
    vi.advanceTimersByTime(120_000);
    oculto = false;
    mudarVisibilidade();

    expect(invalidar).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(DEBOUNCE_MS);
    });

    const chaves = invalidar.mock.calls.map((c) => (c[0] as { queryKey: unknown[] }).queryKey[0]);
    expect(chaves).toEqual(["notifications", "profiles", "shop"]);
  });

  it("volta rapido (menos de 60s) nao dispara nada — trocar de janela nao refaz dados", async () => {
    const invalidar = montar();

    oculto = true;
    mudarVisibilidade();
    vi.advanceTimersByTime(MINIMO_OCULTO_MS - 1_000);
    oculto = false;
    mudarVisibilidade();
    await act(async () => {
      vi.advanceTimersByTime(DEBOUNCE_MS);
    });

    expect(invalidar).not.toHaveBeenCalled();
  });

  it("duas retomadas completas geram uma rodada cada (sem cascata)", async () => {
    const invalidar = montar();

    for (const _ of [1, 2]) {
      oculto = true;
      mudarVisibilidade();
      vi.advanceTimersByTime(61_000);
      oculto = false;
      mudarVisibilidade();
      await act(async () => {
        vi.advanceTimersByTime(DEBOUNCE_MS);
      });
    }

    expect(invalidar).toHaveBeenCalledTimes(6);
  });
});
