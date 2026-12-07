// Etapa 171: voltar do segundo plano precisa buscar de novo o que esta na tela.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { QueryClient } from "@tanstack/react-query";
import { atualizarAoVoltarDoSegundoPlano } from "@/lib/segundoPlano";

function definirVisibilidade(estado: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => estado });
  document.dispatchEvent(new Event("visibilitychange"));
}

function esconderPor(segundos: number) {
  definirVisibilidade("hidden");
  vi.advanceTimersByTime(segundos * 1000);
  definirVisibilidade("visible");
}

let desligar: (() => void) | undefined;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-08T12:00:00Z"));
  definirVisibilidade("visible");
});

afterEach(() => {
  desligar?.();
  desligar = undefined;
  vi.useRealTimers();
  definirVisibilidade("visible");
});

describe("volta do segundo plano (etapa 171)", () => {
  it("revalida as queries ativas depois de um tempo real escondido", () => {
    const client = new QueryClient();
    const invalidar = vi.spyOn(client, "invalidateQueries").mockResolvedValue(undefined);
    desligar = atualizarAoVoltarDoSegundoPlano(client);

    esconderPor(120);

    expect(invalidar).toHaveBeenCalledTimes(1);
    expect(invalidar).toHaveBeenCalledWith({ refetchType: "active" });
  });

  it("troca de aba rapida nao dispara rajada de requisicoes", () => {
    const client = new QueryClient();
    const invalidar = vi.spyOn(client, "invalidateQueries").mockResolvedValue(undefined);
    desligar = atualizarAoVoltarDoSegundoPlano(client);

    esconderPor(3);

    expect(invalidar).not.toHaveBeenCalled();
  });

  it("voltar sem ter escondido antes nao invalida nada", () => {
    const client = new QueryClient();
    const invalidar = vi.spyOn(client, "invalidateQueries").mockResolvedValue(undefined);
    desligar = atualizarAoVoltarDoSegundoPlano(client);

    definirVisibilidade("visible");

    expect(invalidar).not.toHaveBeenCalled();
  });

  it("a app liga o tratamento de segundo plano junto com a sincronizacao entre abas", () => {
    const fonte = readFileSync(resolve(__dirname, "..", "components", "Providers.tsx"), "utf8");
    expect(fonte).toMatch(/atualizarAoVoltarDoSegundoPlano\(queryClient\)/);
  });
});