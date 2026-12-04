import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Button } from "@/components/ui/button";

vi.mock("@/hooks/useFeedback", () => ({ useSoundFeedback: () => ({ playSound: vi.fn() }) }));
vi.mock("@/hooks/useHaptics", () => ({ triggerHaptic: vi.fn() }));

describe("feedback de botao em acao assincrona (etapa 64)", () => {
  it("carregando: mostra spinner + loadingText, aria-busy e sem segundo clique", () => {
    const onClick = vi.fn();
    render(
      <Button loading loadingText="Registrando..." onClick={onClick}>
        Check-in
      </Button>,
    );
    const botao = screen.getByRole("button", { name: /registrando/i });
    expect(botao).toHaveAttribute("aria-busy", "true");
    expect(botao).toHaveAttribute("aria-disabled", "true");
    // Continua focavel: o leitor de tela nao perde a referencia do botao.
    expect(botao).not.toBeDisabled();
    expect(botao.querySelector("svg")).not.toBeNull();
    expect(botao.querySelector("svg")!.getAttribute("class")).toContain("motion-safe:animate-spin");

    fireEvent.click(botao);
    fireEvent.click(botao);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("mede o rotulo final para travar a largura (min-width) do botao", () => {
    const medir = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({ width: 137.4, height: 20 } as DOMRect);
    try {
      render(
        <Button loading loadingText="Registrando...">
          Check-in
        </Button>,
      );
      const botao = screen.getByRole("button", { name: /registrando/i });
      expect(botao.style.minWidth).toBe("138px");
      expect(botao.style.position).toBe("relative");
    } finally {
      medir.mockRestore();
    }
  });

  it("sem medida (fonte ainda nao carregada) nao trava largura zero", () => {
    render(
      <Button loading loadingText="Registrando...">
        Check-in
      </Button>,
    );
    const botao = screen.getByRole("button", { name: /registrando/i });
    expect(botao.style.minWidth).toBe("");
  });

  it("fora do carregamento nao anuncia ocupado nem bloqueia o clique", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Resgatar</Button>);
    const botao = screen.getByRole("button", { name: "Resgatar" });
    expect(botao).not.toHaveAttribute("aria-busy");
    fireEvent.click(botao);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
