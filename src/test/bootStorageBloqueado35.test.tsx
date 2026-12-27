import { render, screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Etapa 35: com cookies/storage bloqueados o simples acesso a
 * `window.localStorage` lança SecurityError. O app inteiro caía no
 * ErrorBoundary (tema, acessibilidade, cliente do Supabase) antes de chegar à
 * tela de login.
 */
const locaisOriginais = {
  localStorage: Object.getOwnPropertyDescriptor(window, "localStorage")!,
  sessionStorage: Object.getOwnPropertyDescriptor(window, "sessionStorage")!,
};
const urlOriginal = window.location.href;

beforeAll(() => {
  const bloquear = () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  };
  for (const nome of ["localStorage", "sessionStorage"] as const) {
    Object.defineProperty(window, nome, { configurable: true, get: bloquear });
  }
  // Sem rede no teste: o app tem de desenhar o login mesmo com o backend mudo.
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("sem rede"))));
  window.history.pushState({}, "", "/auth");
});

afterAll(() => {
  Object.defineProperty(window, "localStorage", locaisOriginais.localStorage);
  Object.defineProperty(window, "sessionStorage", locaisOriginais.sessionStorage);
  window.history.pushState({}, "", urlOriginal);
  vi.unstubAllGlobals();
});

describe("boot com o armazenamento do navegador bloqueado (etapa 35)", () => {
  it("chega à tela de login em vez do erro global", async () => {
    const App = (await import("@/App")).default;
    render(<App />);

    expect(await screen.findByLabelText(/^senha$/i, undefined, { timeout: 30_000 })).toBeInTheDocument();
    expect(screen.queryByText(/algo deu errado/i)).toBeNull();
  });
});
