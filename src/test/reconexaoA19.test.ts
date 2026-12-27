// Anexo A19: o toast de "conexao restaurada" existia, mas nada era buscado de
// novo ao voltar online — a tela ficava com o dado velho.
import { createElement, type ReactNode } from "react";
import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, onlineManager, useQuery } from "@tanstack/react-query";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { conectarOnlineManager } from "@/lib/conexaoOnline";

function definirConexao(online: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: online });
  act(() => {
    window.dispatchEvent(new Event(online ? "online" : "offline"));
  });
}

let desligar: (() => void) | undefined;

beforeEach(() => {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
  desligar = conectarOnlineManager();
});

afterEach(() => {
  desligar?.();
  desligar = undefined;
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
  onlineManager.setOnline(true);
});

describe("reconexao refaz o fetch (A19)", () => {
  it("o onlineManager acompanha o navegador em vez de ficar sempre online", () => {
    expect(onlineManager.isOnline()).toBe(true);
    definirConexao(false);
    expect(onlineManager.isOnline()).toBe(false);
    definirConexao(true);
    expect(onlineManager.isOnline()).toBe(true);
  });

  it("refetchOnReconnect busca de novo o que estava na tela ao voltar online", async () => {
    let chamadas = 0;
    const client = new QueryClient({
      defaultOptions: { queries: { refetchOnReconnect: true, retry: false, staleTime: 0 } },
    });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    const { result } = renderHook(
      () =>
        useQuery({
          queryKey: ["a19-teste"],
          queryFn: async () => {
            chamadas += 1;
            return chamadas;
          },
        }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const depoisDoPrimeiroFetch = chamadas;

    definirConexao(false);
    definirConexao(true);

    await waitFor(() => expect(chamadas).toBeGreaterThan(depoisDoPrimeiroFetch));
  });

  it("a app liga o onlineManager e deixa refetchOnReconnect ligado por padrao", () => {
    const fonte = readFileSync(resolve(__dirname, "..", "components", "Providers.tsx"), "utf8");
    expect(fonte).toMatch(/refetchOnReconnect:\s*"always"/);
    expect(fonte).toMatch(/conectarOnlineManager\(\)/);
  });
});
