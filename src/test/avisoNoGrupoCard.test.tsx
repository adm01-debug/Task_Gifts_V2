import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const espiao = vi.hoisted(() => ({
  meuOptOutDoGrupo: vi.fn(),
  definirOptOutDoGrupo: vi.fn(),
}));

vi.mock("@/services/zappMensagensService", () => ({
  zappMensagensService: espiao,
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), warning: vi.fn() }),
}));

import { AvisoNoGrupoCard } from "@/components/notifications/AvisoNoGrupoCard";
import { toast } from "sonner";

function montar() {
  const cliente = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={cliente}>
      <AvisoNoGrupoCard />
    </QueryClientProvider>,
  );
}

describe("AvisoNoGrupoCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("aparece ligado quando o colaborador nao pediu para sair", async () => {
    espiao.meuOptOutDoGrupo.mockResolvedValue(false);
    montar();
    const chave = await screen.findByRole("switch", {
      name: "Receber avisos no grupo do departamento",
    });
    expect(chave).toHaveAttribute("aria-checked", "true");
  });

  it("desligar grava o pedido de saida", async () => {
    espiao.meuOptOutDoGrupo.mockResolvedValue(false);
    espiao.definirOptOutDoGrupo.mockResolvedValue(undefined);
    montar();
    const chave = await screen.findByRole("switch", {
      name: "Receber avisos no grupo do departamento",
    });
    await userEvent.click(chave);
    await waitFor(() => expect(espiao.definirOptOutDoGrupo).toHaveBeenCalledWith(true));
    expect(toast.success).toHaveBeenCalled();
  });

  it("ligar de volta remove o pedido de saida", async () => {
    espiao.meuOptOutDoGrupo.mockResolvedValue(true);
    espiao.definirOptOutDoGrupo.mockResolvedValue(undefined);
    montar();
    const chave = await screen.findByRole("switch", {
      name: "Receber avisos no grupo do departamento",
    });
    expect(chave).toHaveAttribute("aria-checked", "false");
    await userEvent.click(chave);
    await waitFor(() => expect(espiao.definirOptOutDoGrupo).toHaveBeenCalledWith(false));
  });

  it("mostra o erro quando o banco recusa a gravacao", async () => {
    espiao.meuOptOutDoGrupo.mockResolvedValue(false);
    espiao.definirOptOutDoGrupo.mockRejectedValue(new Error("sem permissao"));
    montar();
    const chave = await screen.findByRole("switch", {
      name: "Receber avisos no grupo do departamento",
    });
    await userEvent.click(chave);
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("sem permissao"),
    );
  });
});
