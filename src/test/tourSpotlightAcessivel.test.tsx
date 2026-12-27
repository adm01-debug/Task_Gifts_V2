import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TourSpotlight } from "@/components/onboarding/TourSpotlight";

const tour = vi.hoisted(() => ({
  nextStep: vi.fn(),
  prevStep: vi.fn(),
  skipTour: vi.fn(),
  endTour: vi.fn(),
}));

vi.mock("@/contexts/OnboardingTourContext", () => ({
  useOnboardingTour: () => ({
    activeTour: {
      steps: [
        { target: "#passo-1", title: "Bem-vindo", content: "Primeiro passo" },
        { target: "#passo-2", title: "Sua loja", content: "Segundo passo" },
      ],
    },
    currentStep: 0,
    isActive: true,
    nextStep: tour.nextStep,
    prevStep: tour.prevStep,
    skipTour: tour.skipTour,
    endTour: tour.endTour,
  }),
}));

// Encerra cada render: sem isso o card da rodada anterior continuava no DOM
// e a devolucao de foco acertava o elemento errado (falha intermitente).
afterEach(() => cleanup());

beforeEach(() => {
  Object.values(tour).forEach((fn) => fn.mockClear());
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

// O FocusTrap do cartao assenta o foco no proximo quadro: quem move o foco logo
// depois de montar precisa esperar esse quadro passar.
const proximoQuadro = () => new Promise((resolver) => requestAnimationFrame(resolver));

describe("tour de onboarding por teclado", () => {
  it("o card e um dialogo nomeado e recebe o foco no botao de avancar", async () => {
    render(<TourSpotlight />);

    const card = await screen.findByRole("dialog", { name: /bem-vindo/i });
    expect(card).toHaveAttribute("aria-describedby");

    const proximo = screen.getByRole("button", { name: /próximo/i });
    await waitFor(() => expect(document.activeElement).toBe(proximo));
  });

  it("e modal e o Tab nao sai do cartao para a pagina de tras", async () => {
    // jsdom nao calcula layout: sem isto o FocusTrap nao ve nenhum focavel.
    const offsetParent = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent");
    Object.defineProperty(HTMLElement.prototype, "offsetParent", { configurable: true, get: () => document.body });
    try {
      const usuario = userEvent.setup();
      render(
        <>
          <TourSpotlight />
          <a href="#destino">Loja</a>
        </>,
      );
      const card = await screen.findByRole("dialog", { name: /bem-vindo/i });
      expect(card).toHaveAttribute("aria-modal", "true");
      await waitFor(() => expect(screen.getByRole("button", { name: /próximo/i })).toHaveFocus());

      await proximoQuadro();

      // "Proximo" e o ultimo focavel do cartao: o Tab volta ao primeiro (o X).
      await usuario.tab();
      expect(card.contains(document.activeElement)).toBe(true);
      await usuario.tab({ shift: true });
      expect(screen.getByRole("button", { name: /próximo/i })).toHaveFocus();
    } finally {
      if (offsetParent) Object.defineProperty(HTMLElement.prototype, "offsetParent", offsetParent);
    }
  });

  it("Enter fora do card nao avanca o passo", async () => {
    const usuario = userEvent.setup();
    render(
      <>
        <a href="#destino">Loja</a>
        <TourSpotlight />
      </>,
    );
    await screen.findByRole("dialog", { name: /bem-vindo/i });

    // O card leva o foco para o botao "Proximo" num efeito passivo. Sem esperar
    // esse foco assentar, ele rouba o foco do link DEPOIS do `link.focus()` e o
    // Enter cai dentro do card (flaky real no CI, PR #627).
    const proximo = screen.getByRole("button", { name: /pr.ximo/i });
    await waitFor(() => expect(proximo).toHaveFocus());
    await proximoQuadro();

    const link = screen.getByRole("link", { name: "Loja" });
    link.focus();
    await usuario.keyboard("{Enter}");

    expect(tour.nextStep).not.toHaveBeenCalled();
    expect(tour.skipTour).not.toHaveBeenCalled();
  });

  it("Enter dentro do card avanca, seta esquerda volta e Esc sai", async () => {
    const usuario = userEvent.setup();
    render(<TourSpotlight />);
    await screen.findByRole("dialog", { name: /bem-vindo/i });

    await usuario.keyboard("{Enter}");
    expect(tour.nextStep).toHaveBeenCalledTimes(1);

    await usuario.keyboard("{ArrowLeft}");
    expect(tour.prevStep).toHaveBeenCalledTimes(1);

    await usuario.keyboard("{Escape}");
    expect(tour.skipTour).toHaveBeenCalledTimes(1);
  });

  it("ao encerrar o foco volta para quem abriu o tour", async () => {
    const abridor = document.createElement("button");
    abridor.textContent = "Abrir tour";
    document.body.appendChild(abridor);
    abridor.focus();

    const { unmount } = render(<TourSpotlight />);
    await screen.findByRole("dialog", { name: /bem-vindo/i });
    // O foco sai do abridor num effect posterior ao render do dialogo; sob carga
    // da suite completa ele ainda nao tinha rodado quando findByRole retornou.
    await waitFor(() => expect(document.activeElement).not.toBe(abridor));

    unmount();
    await waitFor(() => expect(document.activeElement).toBe(abridor));
    abridor.remove();
  });
});
