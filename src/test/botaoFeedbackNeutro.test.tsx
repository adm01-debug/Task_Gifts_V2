import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

const haptico = vi.hoisted(() => ({ trigger: vi.fn() }));
const som = vi.hoisted(() => ({ playSound: vi.fn() }));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ triggerHaptic: haptico.trigger }),
  triggerHaptic: haptico.trigger,
}));
vi.mock("@/hooks/useFeedback", () => ({ useSoundFeedback: () => som }));

// O Slot do Radix usa outro contexto de React no vitest; aqui ele vira o
// proprio filho (o que o Radix faz), sem perder onClick/aria do botao.
vi.mock("@radix-ui/react-slot", async () => {
  const { cloneElement, isValidElement } = await import("react");
  return {
    Slot: ({ children, ...props }: { children: React.ReactNode }) =>
      isValidElement(children) ? cloneElement(children, props) : null,
  };
});

import { Button } from "@/components/ui/button";

/**
 * Etapa 56: o clique ainda não é resultado — a API pode recusar (saldo
 * insuficiente, ação bloqueada). Botão não pode tocar som/háptico de sucesso
 * antes de saber.
 */
describe("Button não promete sucesso no clique (etapa 56)", () => {
  it("variante hero não toca som nenhum no clique (o resultado decide)", () => {
    render(<Button variant="hero">Resgatar</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Resgatar" }));
    expect(haptico.trigger).not.toHaveBeenCalledWith("success");
    expect(som.playSound).not.toHaveBeenCalled();
  });

  it("Excluir (destructive) não soa erro enquanto a ação ainda pode dar certo (etapa 74)", () => {
    render(<Button variant="destructive">Excluir</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(som.playSound).not.toHaveBeenCalled();
    expect(haptico.trigger).toHaveBeenCalledWith("light");
  });

  it("asChild (link) tem o mesmo toque do botão normal", () => {
    render(
      <Button asChild>
        <a href="/dashboard">Ir para o Dashboard</a>
      </Button>,
    );
    fireEvent.click(screen.getByRole("link", { name: "Ir para o Dashboard" }));
    expect(haptico.trigger).toHaveBeenCalledWith("light");
    expect(som.playSound).not.toHaveBeenCalled();
  });

  it("asChild repassa o onClick de quem chamou e bloqueia quando desabilitado", () => {
    const clicar = vi.fn();
    const { rerender } = render(
      <Button asChild onClick={clicar}>
        <a href="/dashboard">Ir para o Dashboard</a>
      </Button>,
    );
    // preventDefault no evento evita a navegacao que o jsdom nao implementa.
    const eventoNormal = new MouseEvent("click", { bubbles: true, cancelable: true });
    eventoNormal.preventDefault();
    screen.getByRole("link", { name: "Ir para o Dashboard" }).dispatchEvent(eventoNormal);
    expect(clicar).toHaveBeenCalledTimes(1);

    rerender(
      <Button asChild disabled onClick={clicar}>
        <a href="/dashboard">Ir para o Dashboard</a>
      </Button>,
    );
    const desabilitado = screen.getByRole("link", { name: "Ir para o Dashboard" });
    expect(desabilitado).toHaveAttribute("aria-disabled", "true");
    const evento = new MouseEvent("click", { bubbles: true, cancelable: true });
    desabilitado.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    expect(clicar).toHaveBeenCalledTimes(1);
  });

  it("som explícito declarado por quem conhece o resultado continua valendo", () => {
    render(<Button variant="hero" sound="success">Confirmar</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(som.playSound).toHaveBeenCalledWith("success");
  });
});
