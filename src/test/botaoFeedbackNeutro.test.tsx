import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

const haptico = vi.hoisted(() => ({ trigger: vi.fn() }));
const som = vi.hoisted(() => ({ playSound: vi.fn() }));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ triggerHaptic: haptico.trigger }),
  triggerHaptic: haptico.trigger,
}));
vi.mock("@/hooks/useFeedback", () => ({ useSoundFeedback: () => som }));

import { Button } from "@/components/ui/button";

/**
 * Etapa 56: o clique ainda não é resultado — a API pode recusar (saldo
 * insuficiente, ação bloqueada). Botão não pode tocar som/háptico de sucesso
 * antes de saber.
 */
describe("Button não promete sucesso no clique (etapa 56)", () => {
  it("variante hero toca feedback neutro, não comemoração", () => {
    render(<Button variant="hero">Resgatar</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Resgatar" }));
    expect(haptico.trigger).not.toHaveBeenCalledWith("success");
    expect(som.playSound).not.toHaveBeenCalledWith("success");
    expect(som.playSound).toHaveBeenCalledWith("click");
  });

  it("som explícito declarado por quem conhece o resultado continua valendo", () => {
    render(<Button variant="hero" sound="success">Confirmar</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(som.playSound).toHaveBeenCalledWith("success");
  });
});
