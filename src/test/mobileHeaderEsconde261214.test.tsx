/* eslint-disable @typescript-eslint/no-explicit-any -- dublês dos módulos externos */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { createElement, type ReactNode } from "react";

const direcao = vi.hoisted(() => ({ atual: "up" as "up" | "down", noTopo: true, movel: true }));

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => direcao.movel }));
vi.mock("@/hooks/useScrollDirection", () => ({
  useScrollDirection: () => ({ direction: direcao.atual, isAtTop: direcao.noTopo, scrollY: 0 }),
}));
vi.mock("@/hooks/useScrollHeader", () => ({ useScrollHeader: () => false }));
vi.mock("@/hooks/useSwipeBack", () => ({
  useSwipeBack: () => ({ containerRef: { current: null }, isSwiping: false, progress: 0 }),
}));
vi.mock("@/hooks/useHaptics", () => ({ useHapticFeedback: () => ({ trigger: () => {} }) }));
vi.mock("@/hooks/useNavigationHelpers", () => ({ useSmartBack: () => ({ goBack: () => {} }) }));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: () => {} }) }));
vi.mock("@/components/mobile/PullToRefresh", () => ({
  PullToRefresh: ({ children }: { children: ReactNode }) => createElement("div", null, children),
}));
vi.mock("@/components/navigation/BackLink", () => ({
  BackLink: () => createElement("a", { href: "/" }, "voltar"),
}));
// framer-motion: expõe o alvo do `animate` para o teste nao depender do runtime de animacao.
vi.mock("framer-motion", () => ({
  motion: new Proxy(
    {},
    {
      get: (_alvo, tag: string) => (props: any) => {
        const { animate, initial, transition, children, ...resto } = props;
        return createElement(
          tag,
          { ...resto, "data-animate": animate === undefined ? undefined : JSON.stringify(animate) },
          children
        );
      },
    }
  ),
  AnimatePresence: ({ children }: any) => createElement("div", null, children),
}));

import { MobilePageLayout } from "@/components/mobile/MobilePageLayout";

function renderizar() {
  return render(
    createElement(
      MemoryRouter,
      null,
      <MobilePageLayout title="Agenda">
        <p>conteudo</p>
      </MobilePageLayout>
    )
  );
}

function cabecalho(container: HTMLElement) {
  const header = container.querySelector("header");
  if (!header) throw new Error("header nao renderizado");
  return header;
}

beforeEach(() => {
  direcao.atual = "up";
  direcao.noTopo = true;
  direcao.movel = true;
});

describe("header mobile esconde ao rolar", () => {
  it("esconde o cabecalho quando a pagina desce e mostra quando sobe", () => {
    const { container, unmount } = renderizar();
    expect(cabecalho(container).getAttribute("data-animate")).toBe(JSON.stringify({ y: 0 }));
    unmount();

    direcao.atual = "down";
    direcao.noTopo = false;
    const desceu = renderizar();
    expect(cabecalho(desceu.container).getAttribute("data-animate")).toBe(
      JSON.stringify({ y: "-100%" })
    );
    desceu.unmount();

    direcao.atual = "up";
    const subiu = renderizar();
    expect(cabecalho(subiu.container).getAttribute("data-animate")).toBe(JSON.stringify({ y: 0 }));
    subiu.unmount();
  });

  it("no topo da pagina o cabecalho fica visivel mesmo rolando para baixo", () => {
    direcao.atual = "down";
    direcao.noTopo = true;
    const { container } = renderizar();
    expect(cabecalho(container).getAttribute("data-animate")).toBe(JSON.stringify({ y: 0 }));
  });

  it("no desktop o layout entrega so o conteudo (sem cabecalho movel)", () => {
    direcao.movel = false;
    direcao.atual = "down";
    direcao.noTopo = false;
    const { container } = renderizar();
    expect(container.querySelector("header")).toBeNull();
    expect(container.textContent).toContain("conteudo");
  });
});
