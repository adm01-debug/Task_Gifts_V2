import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { OfflineIndicator } from "@/components/OfflineIndicator";

const toastSuccess = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: vi.fn(),
  },
}));

function definirConexao(online: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: online });
  act(() => {
    window.dispatchEvent(new Event(online ? "online" : "offline"));
  });
}

beforeEach(() => {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
});

afterEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
});

describe("aviso de offline diz o que espera a conexao (A2)", () => {
  it("a faixa avisa que nada e enviado sozinho e o que concluir depois", () => {
    render(<OfflineIndicator />);

    definirConexao(false);

    expect(screen.getByText(/resgates, kudos e check-in ficam bloqueados/i)).toBeInTheDocument();
    expect(screen.getByText(/nada pendente . enviado sozinho/i)).toBeInTheDocument();
    expect(screen.getByText(/conclua estas a..es quando reconectar/i)).toBeInTheDocument();
  });

  it("o toast de reconexao fala do que voltou, nao de fila pendente", () => {
    render(<OfflineIndicator />);

    definirConexao(false);
    definirConexao(true);

    expect(toastSuccess).toHaveBeenCalled();
    const chamadas = toastSuccess.mock.calls;
    const [mensagem] = chamadas[chamadas.length - 1] as [string];
    expect(mensagem).toMatch(/conex.o restaurada/i);
    expect(mensagem).toMatch(/resgates, kudos e check-in voltaram/i);
    expect(mensagem).not.toMatch(/nada ficou pendente/i);
  });

  it("a faixa continua anunciada para o leitor de tela e oferece reconectar", () => {
    render(<OfflineIndicator />);

    definirConexao(false);

    expect(screen.getByRole("alert")).toHaveAttribute("aria-live", "assertive");
    expect(screen.getByRole("button", { name: /reconectar/i })).toBeEnabled();
  });
});
