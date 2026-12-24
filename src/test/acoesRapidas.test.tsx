import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const papel = { isManager: false };
vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => papel }));
vi.mock("framer-motion", async () => {
  const real = await vi.importActual<typeof import("framer-motion")>("framer-motion");
  const criar = (tag: string) =>
    ({ children, variants, initial, animate, whileHover, whileTap, transition, ...props }: any) => {
      const Componente = real.motion[tag as "div"] as unknown as React.ComponentType<Record<string, unknown>>;
      return <Componente {...props}>{children}</Componente>;
    };
  return {
    ...real,
    motion: new Proxy(real.motion, {
      get: (alvo, prop: string) =>
        ["div", "button", "span"].includes(prop) ? criar(prop) : Reflect.get(alvo, prop),
    }),
  };
});

import { QuickActions } from "@/components/StatsGrid";

const renderizar = () =>
  render(
    <MemoryRouter>
      <QuickActions />
    </MemoryRouter>,
  );

describe("Ações rápidas do dashboard (etapa 97)", () => {
  beforeEach(() => {
    papel.isManager = false;
  });

  it("colaborador vê uma ação preenchida e rótulos que batem com o destino", () => {
    renderizar();
    const botoes = screen.getAllByRole("button");
    expect(botoes).toHaveLength(3);
    expect(botoes.filter((b) => b.getAttribute("data-acao-primaria") === "sim")).toHaveLength(1);

    expect(screen.getByRole("button", { name: /Dar kudos/ })).toHaveAttribute(
      "data-acao-primaria",
      "sim",
    );
    expect(screen.getByRole("button", { name: /Loja/ })).toBeInTheDocument();
    expect(screen.queryByText("Evento")).not.toBeInTheDocument();
  });

  it("gestor vê 'Criar missão' como ação primária e 'Trilhas' em contorno", () => {
    papel.isManager = true;
    renderizar();
    const primaria = screen.getByRole("button", { name: /Criar missão/ });
    expect(primaria).toHaveAttribute("data-acao-primaria", "sim");
    const trilhas = screen.getByRole("button", { name: /Trilhas/ });
    expect(trilhas).not.toHaveAttribute("data-acao-primaria");
    expect(trilhas.getAttribute("aria-label")).toContain("/trails");
  });

  it("contêiner quebra linha no celular e ação tem alvo de 44px", () => {
    const { container } = renderizar();
    const caixa = container.querySelector('[data-tour="quick-actions"]');
    expect(caixa?.className).toContain("flex-wrap");
    const botao = screen.getAllByRole("button")[0];
    // E083 do PLANO-150 mexeu so no <Button>: estas acoes sao motion.button
    // proprios e continuam com alvo de toque fixo, nao com o h-10 do desktop.
    expect(botao.className).toContain("min-h-[44px]");
    expect(botao.className).not.toContain("pointer-coarse");
  });
});
