import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { NetworkStatusBar } from "@/components/mobile/NetworkStatusBar";

/**
 * Etapa 136 do plano de UX: rede e carregamento como regioes vivas.
 * A faixa offline ja tinha role=alert (etapa 88); a pilula "Conexao lenta" e
 * "Carregando" aparecia sem role nenhum e ainda cobria o texto da faixa.
 */

const estadoRede = { isPending: false, isSlow: false, isOnline: true, shouldShow: false };

vi.mock("@/hooks/useNetworkStatus", () => ({
  useNetworkPendingIndicator: () => estadoRede,
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function definirConexao(online: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: online });
  act(() => {
    window.dispatchEvent(new Event(online ? "online" : "offline"));
  });
}

beforeEach(() => {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
  estadoRede.isPending = false;
  estadoRede.isSlow = false;
  estadoRede.isOnline = true;
  estadoRede.shouldShow = false;
});

afterEach(() => {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
});

describe("estados de rede anunciados ao leitor de tela", () => {
  it("a pilula de conexao lenta e uma regiao viva com o texto", () => {
    estadoRede.isSlow = true;
    estadoRede.shouldShow = true;
    render(<NetworkStatusBar />);
    const regiao = screen.getByRole("status");
    expect(regiao).toHaveAttribute("aria-live", "polite");
    expect(regiao).toHaveTextContent(/conexão lenta/i);
  });

  it("a pilula de carregamento tambem e anunciada e nao fica sobre a faixa offline", () => {
    estadoRede.isPending = true;
    estadoRede.shouldShow = true;
    render(<NetworkStatusBar />);
    const regiao = screen.getByRole("status");
    expect(regiao).toHaveTextContent(/carregando/i);
    // A faixa offline ocupa z-toast; a pilula fica abaixo para nao cobrir o aviso.
    expect(regiao.className).toContain("z-toast");
  });

  it("sem trabalho pendente nao ha regiao viva vazia", () => {
    render(<NetworkStatusBar />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("perder a conexao anuncia o modo offline; voltar anuncia a reconexao", async () => {
    render(<OfflineIndicator />);
    definirConexao(false);
    const faixa = screen.getByRole("alert");
    expect(faixa).toHaveAttribute("aria-live", "assertive");
    expect(faixa).toHaveTextContent(/modo offline/i);

    // A saida animada leva alguns quadros; espera a faixa sumir do DOM.
    definirConexao(true);
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
});
