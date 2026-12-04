import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";

/**
 * Etapa 61: registerType "prompt" + aviso "Nova versao pronta / Atualizar".
 * O service worker nunca recarrega sozinho com formulario aberto.
 */
const mocks = vi.hoisted(() => ({
  atualizar: vi.fn(),
  guarda: {
    registrarInterceptador: vi.fn(() => () => {}),
    tentarSaida: vi.fn(() => false),
    registrarSaidaPendente: vi.fn(),
    continuarNavegacao: vi.fn(),
    cancelarNavegacao: vi.fn(),
  },
}));

let precisaAtualizar = false;

vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: () => ({
    needRefresh: [precisaAtualizar, (v: boolean) => { precisaAtualizar = v; }],
    offlineReady: [false, () => {}],
    updateServiceWorker: mocks.atualizar,
  }),
}));

vi.mock("@/contexts/NavigationGuardContext", () => ({
  useNavigationGuardContext: () => mocks.guarda,
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));

import { AtualizacaoDoApp } from "@/components/AtualizacaoDoApp";

describe("aviso de atualizacao do PWA (etapa 61)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    precisaAtualizar = false;
    mocks.atualizar.mockReset();
    mocks.guarda.tentarSaida.mockReturnValue(false);
  });
  afterEach(() => vi.useRealTimers());

  it("nao mostra nada sem versao nova", () => {
    render(<AtualizacaoDoApp />);
    expect(screen.queryByText("Nova versão pronta")).toBeNull();
  });

  it("mostra o aviso depois de 3 s e so recarrega no clique", async () => {
    precisaAtualizar = true;
    render(<AtualizacaoDoApp />);

    expect(screen.queryByText("Nova versão pronta")).toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3100);
    });
    expect(screen.getByText("Nova versão pronta")).toBeTruthy();
    expect(mocks.atualizar).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Atualizar/ }));
    expect(mocks.atualizar).toHaveBeenCalledWith(true);
    expect(mocks.guarda.registrarSaidaPendente).toHaveBeenCalledWith(true);
  });

  it("com formulario sujo nao recarrega sozinho mesmo ocioso", async () => {
    precisaAtualizar = true;
    mocks.guarda.tentarSaida.mockReturnValue(true);
    render(<AtualizacaoDoApp />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3 * 60 * 1000);
    });
    expect(mocks.atualizar).not.toHaveBeenCalled();
    expect(mocks.guarda.cancelarNavegacao).toHaveBeenCalled();
  });

  it("sem formulario, tela ociosa por 2 min aplica a atualizacao", async () => {
    precisaAtualizar = true;
    render(<AtualizacaoDoApp />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2 * 60 * 1000 + 20000);
    });
    expect(mocks.atualizar).toHaveBeenCalledWith(true);
  });
});
