import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Suspense } from "react";

const logger = vi.hoisted(() => ({ error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }));
vi.mock("@/services/loggingService", () => ({ logger }));

import { erroDeChunk, lazyWithRetry } from "@/lib/lazyWithRetry";
import { GlobalErrorBoundary } from "@/components/GlobalErrorBoundary";

/**
 * Etapa 58: deploy novo no meio da sessao fazia o chunk antigo falhar e a tela
 * mostrava "Ops! Algo deu errado ... nossa equipe foi notificada", sem nenhuma
 * acao util (React.lazy relanca o mesmo erro para sempre).
 */
const ERRO_CHUNK = "Failed to fetch dynamically imported module: /assets/Loja-abc.js";

const renderizarComErro = (mensagem: string | null) => {
  const Quebra = () => {
    throw new TypeError(mensagem ?? "");
  };
  const Silencioso = () => null;
  const original = console.error;
  console.error = () => {};
  try {
    return render(
      <MemoryRouter>
        <GlobalErrorBoundary>{mensagem ? <Quebra /> : <Silencioso />}</GlobalErrorBoundary>
      </MemoryRouter>,
    );
  } finally {
    console.error = original;
  }
};

describe("recuperacao de falha de chunk (etapa 58)", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("reconhece o erro de chunk e ignora erro comum", () => {
    expect(erroDeChunk(new TypeError(ERRO_CHUNK))).toBe(true);
    expect(erroDeChunk(new Error("ChunkLoadError: Loading chunk 3 failed"))).toBe(true);
    expect(erroDeChunk(new Error("Cannot read properties of null"))).toBe(false);
  });

  it("tenta o import de novo apos 800 ms antes de desistir", async () => {
    vi.useFakeTimers();
    const importar = vi
      .fn()
      .mockRejectedValueOnce(new TypeError(ERRO_CHUNK))
      .mockResolvedValueOnce({ default: () => <p>loja carregada</p> });
    const Lazy = lazyWithRetry(importar);

    render(
      <MemoryRouter>
        <Suspense fallback={<p>carregando</p>}>
          <Lazy />
        </Suspense>
      </MemoryRouter>,
    );
    expect(screen.getByText("carregando")).toBeTruthy();
    expect(importar).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(900);
    });
    expect(importar).toHaveBeenCalledTimes(2);
    expect(screen.getByText("loja carregada")).toBeTruthy();
    // carregou: a proxima falha pode recarregar de novo
    expect(sessionStorage.getItem("recarga-por-chunk")).toBeNull();
  });

  it("a tela de falha de chunk oferece atualizar, sem falar em equipe notificada", () => {
    renderizarComErro(ERRO_CHUNK);

    expect(screen.getByText("Nova versão disponível")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Atualizar agora/ })).toBeTruthy();
    expect(screen.queryByText(/Nossa equipe foi notificada/)).toBeNull();
    expect(screen.queryByText(/Ops! Algo deu errado/)).toBeNull();
  });

  it("offline mostra aviso de conexao em vez de recarregar", () => {
    const original = navigator.onLine;
    Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
    try {
      renderizarComErro(ERRO_CHUNK);
      expect(screen.getByText("Sem conexão")).toBeTruthy();
      expect(screen.getByRole("button", { name: /Tentar de novo/ })).toBeTruthy();
      expect(screen.queryByRole("button", { name: /Atualizar agora/ })).toBeNull();
    } finally {
      Object.defineProperty(navigator, "onLine", { configurable: true, value: original });
    }
  });

  it("erro comum continua na tela generica com Tentar novamente", () => {
    renderizarComErro("Cannot read properties of null");
    expect(screen.getByText("Ops! Algo deu errado")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Tentar novamente/ })).toBeTruthy();
  });
});
