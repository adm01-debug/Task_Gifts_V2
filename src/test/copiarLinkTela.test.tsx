import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { CopiarLink } from "@/components/navigation/CopiarLink";

/**
 * Etapa 47 do plano de UX: "Copiar link" pega a URL atual (estado da tela) e
 * confirma com toast; no celular usa a share sheet do sistema.
 */

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/components/ui/sonner", () => ({ toast }));

const escrever = vi.fn();
const compartilhar = vi.fn();

function montar() {
  return render(<CopiarLink />);
}

beforeEach(() => {
  toast.mockReset();
  escrever.mockReset().mockResolvedValue(undefined);
  compartilhar.mockReset();
  Object.defineProperty(navigator, "clipboard", { value: { writeText: escrever }, configurable: true });
  window.history.replaceState({}, "", "/loja?item=abc&aba=history");
});

afterEach(() => {
  // @ts-expect-error share nao existe no tipo padrao do jsdom
  delete navigator.share;
});

describe("copiar link da tela", () => {
  it("copia a URL atual, com a query, e confirma com toast", async () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: /copiar link/i }));
    await waitFor(() => expect(escrever).toHaveBeenCalledTimes(1));
    expect(escrever).toHaveBeenCalledWith(expect.stringContaining("/loja?item=abc&aba=history"));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Link copiado" })));
  });

  it("no celular abre a share sheet em vez de copiar", async () => {
    Object.defineProperty(navigator, "share", { value: compartilhar, configurable: true });
    montar();
    fireEvent.click(screen.getByRole("button", { name: /copiar link/i }));
    await waitFor(() => expect(compartilhar).toHaveBeenCalledTimes(1));
    expect(compartilhar.mock.calls[0][0].url).toContain("/loja?item=abc");
    expect(escrever).not.toHaveBeenCalled();
  });

  it("cancelar a share sheet nao tenta copiar nem avisa", async () => {
    const cancelado = Object.assign(new Error("cancelado"), { name: "AbortError" });
    Object.defineProperty(navigator, "share", { value: vi.fn().mockRejectedValue(cancelado), configurable: true });
    montar();
    fireEvent.click(screen.getByRole("button", { name: /copiar link/i }));
    await waitFor(() => expect(navigator.share).toHaveBeenCalled());
    expect(escrever).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });

  it("sem clipboard avisa em vez de fingir que copiou", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    montar();
    fireEvent.click(screen.getByRole("button", { name: /copiar link/i }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" })));
  });
});
