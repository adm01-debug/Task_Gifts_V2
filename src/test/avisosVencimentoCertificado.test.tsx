import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";

/**
 * `useCheckExpiringCertifications` nao tinha gatilho nenhum: sem cron, a
 * notificacao de certificacao expirando nunca era criada.
 */
const verificar = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

vi.mock("@/services/certificationsService", () => ({
  certificationsService: {
    checkAndNotifyExpiringCertifications: verificar,
    getExpiringCertifications: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useAvisosDeVencimento } from "@/hooks/useCertifications";

function Sonda() {
  useAvisosDeVencimento();
  return null;
}

function montar(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("avisos de vencimento de certificação", () => {
  beforeEach(() => {
    verificar.mockClear();
    localStorage.clear();
  });

  it("verifica uma vez e registra o dia para não repetir", async () => {
    const { unmount } = montar(<Sonda />);
    await vi.waitFor(() => expect(verificar).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(localStorage.length).toBe(1));
    unmount();

    montar(<Sonda />);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(verificar).toHaveBeenCalledTimes(1);
  });

  it("dia seguinte volta a verificar", async () => {
    const chaveAntiga = `certificacoes:aviso-vencimento:u1:${new Date(Date.now() - 86400000).toISOString().slice(0, 10)}`;
    localStorage.setItem(chaveAntiga, "1");

    montar(<Sonda />);
    await vi.waitFor(() => expect(verificar).toHaveBeenCalledTimes(1));
  });
});
