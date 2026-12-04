import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const reduzirMovimento = vi.hoisted(() => ({ valor: false }));
const tipoDeNavegacao = vi.hoisted(() => ({ valor: "PUSH" as "PUSH" | "POP" | "REPLACE" }));
const movimento = vi.hoisted(() => ({ inicial: [] as unknown[] }));
vi.mock("framer-motion", async (original) => {
  const real = await original<typeof import("framer-motion")>();
  const { forwardRef, createElement } = await import("react");
  return {
    ...real,
    useReducedMotion: () => reduzirMovimento.valor,
    motion: {
      ...real.motion,
      div: forwardRef((props: Record<string, unknown>, ref) => {
        movimento.inicial.push(props.initial);
        const { initial: _i, animate: _a, exit: _e, transition: _t, whileHover: _h, whileTap: _p, ...resto } = props;
        return createElement("div", { ...resto, ref });
      }),
    },
  };
});

// Só a direção é trocada entre os casos; a saída fica com o AnimatePresence do
// App, então aqui interessa o primeiro quadro (prop `initial`) de cada tela.
vi.mock("react-router-dom", async (original) => {
  const real = await original<typeof import("react-router-dom")>();
  return { ...real, useNavigationType: () => tipoDeNavegacao.valor };
});

import { PageTransition } from "@/components/navigation/PageTransition";

const Tela = ({ rotulo }: { rotulo: string }) => (
  <PageTransition>
    <p>{rotulo}</p>
  </PageTransition>
);

/** Último primeiro quadro pedido à animação (prop `initial` do motion.div). */
const primeiroQuadro = () =>
  JSON.stringify(movimento.inicial[movimento.inicial.length - 1]);

describe("Transição direcional (etapa 50)", () => {
  beforeEach(() => {
    movimento.inicial.length = 0;
  });

  const montar = (rotulo: string) =>
    render(
      <MemoryRouter>
        <Tela rotulo={rotulo} />
      </MemoryRouter>,
    );

  it("Voltar/Avançar (POP) entra pela esquerda; navegar (PUSH) pela direita", async () => {
    reduzirMovimento.valor = false;

    tipoDeNavegacao.valor = "POP";
    const voltando = montar("volta");
    await screen.findByText("volta");
    expect(primeiroQuadro()).toContain('"x":-12');
    voltando.unmount();

    tipoDeNavegacao.valor = "PUSH";
    montar("avanca");
    await screen.findByText("avanca");
    expect(primeiroQuadro()).toContain('"x":12');
  });

  it("com prefers-reduced-motion nenhum deslocamento é aplicado", async () => {
    reduzirMovimento.valor = true;
    tipoDeNavegacao.valor = "PUSH";
    montar("sem-movimento");
    await screen.findByText("sem-movimento");
    expect(primeiroQuadro()).not.toContain('"x"');
  });
});
