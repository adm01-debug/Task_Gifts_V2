import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { aoPressionarTecla } from "@/lib/teclado";

const expandir = vi.fn();
const navegar = vi.fn();

vi.mock("react-router-dom", async (original) => {
  const mod = await original<typeof import("react-router-dom")>();
  return { ...mod, useNavigate: () => navegar };
});

vi.mock("@/components/ui/card", () => ({
  Card: ({ children, ...resto }: any) => <div {...resto}>{children}</div>,
  CardContent: ({ children, ...resto }: any) => <div {...resto}>{children}</div>,
  CardHeader: ({ children, ...resto }: any) => <div {...resto}>{children}</div>,
  CardTitle: ({ children, ...resto }: any) => <div {...resto}>{children}</div>,
  CardDescription: ({ children, ...resto }: any) => <div {...resto}>{children}</div>,
  CardFooter: ({ children, ...resto }: any) => <div {...resto}>{children}</div>,
}));

vi.mock("framer-motion", async () => {
  const React = await import("react");
  const semAnimacao = React.forwardRef(({ children, initial, animate, transition, layout, whileHover, whileTap, variants, exit, ...resto }: any, ref: any) => (
    <div ref={ref} {...resto}>{children}</div>
  ));
  semAnimacao.displayName = "semAnimacao";
  const passthrough = () => semAnimacao;
  return {
    motion: new Proxy({}, { get: passthrough }),
    AnimatePresence: ({ children }: any) => <>{children}</>,
  };
});

import { CheckinCard } from "@/components/checkins/CheckinCard";

beforeEach(() => {
  expandir.mockReset();
  navegar.mockReset();
});

describe("E132 — cartões clicáveis viram alvos acionáveis por teclado", () => {
  it("Enter dentro do cartão abre o check-in", () => {
    const onSelect = vi.fn();
    render(
      <CheckinCard
        checkin={{ id: "c1", employee: { display_name: "Ana" }, scheduled_at: "2026-03-10T14:00:00Z", status: "pending" } as any}
        onSelect={onSelect}
        onPrepare={vi.fn()}
        isPreparationLoading={false}
      />
    );
    const alvo = screen.getByRole("button", { name: /abrir check-in de ana/i });
    fireEvent.keyDown(alvo, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("Espaço não rola a página porque o padrão é cancelado", () => {
    const onSelect = vi.fn();
    render(
      <CheckinCard
        checkin={{ id: "c1", employee: { display_name: "Ana" }, scheduled_at: "2026-03-10T14:00:00Z", status: "pending" } as any}
        onSelect={onSelect}
        onPrepare={vi.fn()}
        isPreparationLoading={false}
      />
    );
    const alvo = screen.getByRole("button", { name: /abrir check-in/i });
    const evento = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
    alvo.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
  });

  it("tecla comum não aciona o cartão", () => {
    const onSelect = vi.fn();
    render(
      <CheckinCard
        checkin={{ id: "c1", employee: { display_name: "Ana" }, scheduled_at: "2026-03-10T14:00:00Z", status: "pending" } as any}
        onSelect={onSelect}
        onPrepare={vi.fn()}
        isPreparationLoading={false}
      />
    );
    fireEvent.keyDown(screen.getByRole("button", { name: /abrir check-in/i }), { key: "a" });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("o helper ignora eventos de filhos para não abrir duas vezes", () => {
    const acao = vi.fn();
    const pai = document.createElement("div");
    const filho = document.createElement("span");
    pai.appendChild(filho);
    document.body.appendChild(pai);
    const tratador = aoPressionarTecla(acao);
    tratador({ target: filho, currentTarget: pai, key: "Enter", preventDefault: vi.fn() } as any);
    expect(acao).not.toHaveBeenCalled();
    document.body.removeChild(pai);
  });
});
