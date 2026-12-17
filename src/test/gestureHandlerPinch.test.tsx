import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ trigger: vi.fn(), vibrate: vi.fn() }),
}));

import { GestureHandler } from "@/components/mobile/GestureHandler";

const alvo = () => screen.getByTestId("conteudo");

const dedo = (tipo: "pointerDown" | "pointerMove" | "pointerUp", id: number, x: number, y: number) => {
  fireEvent[tipo](alvo(), { pointerId: id, clientX: x, clientY: y, isPrimary: id === 1 });
};

const ultimaEscala = (onPinch: ReturnType<typeof vi.fn>) => {
  const chamadas = onPinch.mock.calls;
  return chamadas[chamadas.length - 1]?.[0] as number;
};

describe("GestureHandler — pinch", () => {
  it("reporta a escala relativa ao inicio do gesto de dois dedos", () => {
    const onPinch = vi.fn();
    const onPinchEnd = vi.fn();
    render(
      <GestureHandler onPinch={onPinch} onPinchEnd={onPinchEnd}>
        <div data-testid="conteudo">conteudo</div>
      </GestureHandler>,
    );

    dedo("pointerDown", 1, 0, 0);
    dedo("pointerDown", 2, 100, 0);
    // distancia inicial 100 -> 200 = escala 2
    dedo("pointerMove", 2, 200, 0);

    expect(onPinch).toHaveBeenCalledTimes(1);
    expect(onPinch.mock.calls[0][0]).toBeCloseTo(2);

    dedo("pointerUp", 1, 0, 0);
    dedo("pointerUp", 2, 200, 0);

    expect(onPinchEnd).toHaveBeenCalledTimes(1);
  });

  it("nao dispara pinch com um unico dedo (rolagem continua normal)", () => {
    const onPinch = vi.fn();
    render(
      <GestureHandler onPinch={onPinch}>
        <div data-testid="conteudo">conteudo</div>
      </GestureHandler>,
    );

    dedo("pointerDown", 1, 0, 0);
    dedo("pointerMove", 1, 0, 120);
    dedo("pointerUp", 1, 0, 120);

    expect(onPinch).not.toHaveBeenCalled();
  });

  it("encerra o gesto quando um dedo sai e recalcula a base no gesto seguinte", () => {
    const onPinch = vi.fn();
    const onPinchEnd = vi.fn();
    render(
      <GestureHandler onPinch={onPinch} onPinchEnd={onPinchEnd}>
        <div data-testid="conteudo">conteudo</div>
      </GestureHandler>,
    );

    dedo("pointerDown", 1, 0, 0);
    dedo("pointerDown", 2, 100, 0);
    dedo("pointerMove", 2, 200, 0);
    expect(ultimaEscala(onPinch)).toBeCloseTo(2);

    // um dedo sai: o gesto de dois dedos terminou
    dedo("pointerUp", 2, 200, 0);
    expect(onPinchEnd).toHaveBeenCalledTimes(1);

    // novo dedo entra a 300px do primeiro: nova base = 300, nao 100
    dedo("pointerDown", 3, 300, 0);
    dedo("pointerMove", 3, 600, 0);
    expect(ultimaEscala(onPinch)).toBeCloseTo(2);
    expect(onPinchEnd).toHaveBeenCalledTimes(1);
  });
});