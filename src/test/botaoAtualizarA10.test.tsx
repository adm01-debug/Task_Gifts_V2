import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const toasts = vi.hoisted(() => ({ avisar: vi.fn() }));
vi.mock("@/components/ui/sonner", () => ({ toast: toasts.avisar, Toaster: () => null }));
vi.mock("@/hooks/useHaptics", () => {
  const h = { buttonPress: vi.fn(), trigger: vi.fn(), triggerHaptic: vi.fn() };
  return { ...h, useHapticFeedback: () => h };
});
vi.mock("@/hooks/useOrganization", () => ({ useOrganization: () => ({ data: null }) }));
const tela = vi.hoisted(() => ({ mobile: false }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => tela.mobile }));

import { BotaoAtualizar } from "@/components/navigation/BotaoAtualizar";
import { PageShell } from "@/components/navigation/PageShell";

beforeEach(() => {
  toasts.avisar.mockClear();
  tela.mobile = false;
});

/**
 * Anexo A10: o pull-to-refresh só existe no celular e não tem equivalente para
 * teclado/leitor de tela. O botão "Atualizar" usa o mesmo caminho.
 */
describe("botao de atualizar (A10)", () => {
  it("atualiza e confirma, com o rotulo acessivel", async () => {
    const atualizar = vi.fn().mockResolvedValue(undefined);
    render(createElement(BotaoAtualizar, { onAtualizar: atualizar }));

    const botao = screen.getByRole("button", { name: /atualizar dados desta tela/i });
    fireEvent.click(botao);

    await waitFor(() => expect(atualizar).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toasts.avisar).toHaveBeenCalledTimes(1));
    const confirmacao = toasts.avisar.mock.calls[0][0] as { title: string };
    expect(confirmacao.title).toMatch(/tela atualizada/i);
    expect(botao).toBeEnabled();
  });

  it("trava o botao enquanto atualiza, sem disparar duas vezes", async () => {
    let liberar: () => void = () => {};
    const atualizar = vi.fn(
      () => new Promise<void>((resolve) => {
        liberar = resolve;
      }),
    );
    render(createElement(BotaoAtualizar, { onAtualizar: atualizar }));

    const botao = screen.getByRole("button", { name: /atualizar dados desta tela/i });
    fireEvent.click(botao);
    fireEvent.click(botao);

    expect(atualizar).toHaveBeenCalledTimes(1);
    expect(botao).toBeDisabled();

    liberar();
    await waitFor(() => expect(botao).toBeEnabled());
  });

  it("falha mostra o erro com nova tentativa que refaz a atualizacao", async () => {
    const atualizar = vi.fn().mockRejectedValueOnce(new Error("sem rede")).mockResolvedValueOnce(undefined);
    render(createElement(BotaoAtualizar, { onAtualizar: atualizar }));

    fireEvent.click(screen.getByRole("button", { name: /atualizar dados desta tela/i }));

    await waitFor(() => expect(toasts.avisar).toHaveBeenCalled());
    const chamadas = toasts.avisar.mock.calls;
    const chamada = chamadas[chamadas.length - 1]?.[0] as { title: string; variant: string; action?: { onClick: () => void } };
    expect(chamada.title).toMatch(/n.o foi poss.vel atualizar/i);
    expect(chamada.variant).toBe("destructive");
    expect(chamada.action?.onClick).toBeTypeOf("function");

    chamada.action?.onClick();
    await waitFor(() => expect(atualizar).toHaveBeenCalledTimes(2));
  });

  it("o PageShell mostra o botao no cabecalho ao lado de copiar link (fora do celular)", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(MemoryRouter, { initialEntries: ["/checkins"] }, createElement(PageShell, { title: "Check-ins", children: createElement("p", null, "conteudo") })),
      ),
    );

    expect(screen.getByRole("button", { name: /atualizar dados desta tela/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /copiar link desta tela/i })).toBeInTheDocument();
  });

  it("no celular nao aparece: la o gesto de puxar atualiza e o cabecalho nao tem icone", () => {
    tela.mobile = true;
    render(createElement(BotaoAtualizar, { onAtualizar: vi.fn() }));

    expect(screen.queryByRole("button", { name: /atualizar dados desta tela/i })).toBeNull();
  });
});
