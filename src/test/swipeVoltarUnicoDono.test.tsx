import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { MemoryRouter } from "react-router-dom";

/**
 * Achado do Anexo B1 do plano de 200 etapas: `useSwipeBack` chamava
 * `onNavigate` E `navigate(-1)` no mesmo gesto, e o `MobilePageLayout`
 * descartava o `containerRef` do hook - entao o indicador de swipe nunca
 * aparecia e, quando o ref fosse ligado, um arrasto voltaria duas telas.
 */

const navegar = vi.fn();
vi.mock("react-router-dom", async (original) => ({
  ...(await original<typeof import("react-router-dom")>()),
  useNavigate: () => navegar,
}));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ trigger: vi.fn() }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/hooks/useScrollHeader", () => ({ useScrollHeader: () => false }));
const voltar = vi.fn();
vi.mock("@/hooks/useNavigationHelpers", () => ({ useSmartBack: () => ({ goBack: voltar }) }));
vi.mock("@/components/mobile/PullToRefresh", () => ({
  PullToRefresh: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

import { useSwipeBack } from "@/hooks/useSwipeBack";
import { MobilePageLayout } from "@/components/mobile/MobilePageLayout";

function toque(tipo: string, clientX: number) {
  const evento = new Event(tipo, { bubbles: true, cancelable: true });
  Object.defineProperty(evento, "touches", { value: [{ clientX, clientY: 40 }] });
  return evento;
}

function AreaComSwipe({ onNavigate }: { onNavigate: () => void }) {
  const { containerRef, isSwiping } = useSwipeBack({ onNavigate });
  useEffect(() => {
    containerRef.current?.setAttribute("data-pendurado", isSwiping ? "sim" : "nao");
  }, [containerRef, isSwiping]);
  return <div data-testid="area" ref={containerRef} />;
}

describe("gesto de voltar no mobile", () => {
  afterEach(() => {
    navegar.mockClear();
    voltar.mockClear();
  });

  it("chama o handler do consumidor uma vez e nao navega por conta propria", async () => {
    const aoVoltar = vi.fn();
    render(
      <MemoryRouter initialEntries={["/ponto"]}>
        <AreaComSwipe onNavigate={aoVoltar} />
      </MemoryRouter>,
    );
    const area = screen.getByTestId("area");

    // Os handlers leem o estado do render anterior, como no navegador: cada
    // passo precisa de um novo render antes de disparar o proximo toque.
    await act(async () => {
      area.dispatchEvent(toque("touchstart", 5));
    });
    await act(async () => {
      area.dispatchEvent(toque("touchmove", 120));
    });
    await act(async () => {
      area.dispatchEvent(toque("touchend", 120));
    });

    expect(aoVoltar).toHaveBeenCalledTimes(1);
    expect(navegar).not.toHaveBeenCalled();
  });

  it("o layout mobile liga o ref do hook e mostra o indicador durante o arrasto", async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/ponto"]}>
        <MobilePageLayout title="Controle de Ponto">
          <p>conteudo</p>
        </MobilePageLayout>
      </MemoryRouter>,
    );

    const area = container.firstElementChild as HTMLElement;
    await act(async () => {
      area.dispatchEvent(toque("touchstart", 5));
    });

    expect(screen.getByText("Controle de Ponto")).toBeInTheDocument();
    expect(container.ownerDocument.querySelector("div.fixed.left-2")).not.toBeNull();
  });
});
