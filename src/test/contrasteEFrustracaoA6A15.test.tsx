import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { useDeteccaoDeFrustracao } from "@/hooks/useDeteccaoDeFrustracao";
import { eventosNaFila, limparEventos } from "@/lib/trackEventos";

/**
 * Anexo A6 (texto sobre gradiente) e A15 (rage-click e toque morto).
 */

const RAIZ = path.resolve(__dirname, "..", "..");
const ler = (rel: string) => fs.readFileSync(path.join(RAIZ, rel), "utf-8");

describe("A6 contraste do texto sobre gradiente claro", () => {
  it("nao usa texto branco sobre tinta de 10% do token warning", () => {
    const infratores = [
      "src/components/FlashSalesBanner.tsx",
      "src/components/shop-admin/PromotionsManager.tsx",
      "src/components/LiveLeaderboard.tsx",
      "src/components/ui/level-up-celebration.tsx",
    ].filter((rel) => /from-warning\/10\s+to-warning\/10[^"`]*text-white/.test(ler(rel)));
    expect(infratores).toEqual([]);
  });

  it("o selo do primeiro lugar usa texto escuro sobre o dourado", () => {
    expect(ler("src/components/LiveLeaderboard.tsx")).toMatch(/from-warning to-warning\/85 text-warning-foreground/);
  });

  it("o banner de oferta relampago usa texto de primeiro plano", () => {
    expect(ler("src/components/FlashSalesBanner.tsx")).toMatch(/to-pink-500\/20 text-foreground/);
  });
});

function Barra({ destinoAtual }: { destinoAtual: string }) {
  const { aoClicar } = useDeteccaoDeFrustracao(destinoAtual);
  return (
    <nav aria-label="barra" onClickCapture={aoClicar}>
      <a href={destinoAtual} onClick={(e) => e.preventDefault()}>
        Loja
      </a>
    </nav>
  );
}

const eventosDe = (nome: string) => eventosNaFila().filter((e) => e.evento === nome);

describe("A15 frustracao no toque", () => {
  beforeEach(() => {
    limparEventos();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    vi.stubEnv("VITE_ENABLE_ANALYTICS", "true");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("tres cliques no mesmo ponto em menos de 1s viram nav_rage_click", () => {
    render(<Barra destinoAtual="/loja" />);
    const link = screen.getByText("Loja");

    for (let i = 0; i < 3; i++) {
      fireEvent.click(link, { clientX: 10, clientY: 10 });
      act(() => vi.advanceTimersByTime(100));
    }

    expect(eventosDe("nav_rage_click")).toHaveLength(1);
    expect(eventosDe("nav_rage_click")[0].dados).toMatchObject({ route: "/loja" });
  });

  it("cliques espalhados nao contam como rage-click", () => {
    render(<Barra destinoAtual="/loja" />);
    const link = screen.getByText("Loja");

    fireEvent.click(link, { clientX: 10, clientY: 10 });
    act(() => vi.advanceTimersByTime(100));
    fireEvent.click(link, { clientX: 200, clientY: 200 });
    act(() => vi.advanceTimersByTime(100));
    fireEvent.click(link, { clientX: 400, clientY: 400 });

    expect(eventosDe("nav_rage_click")).toHaveLength(0);
  });

  it("clicar no item da tela onde ja esta vira nav_toque_morto", () => {
    render(<Barra destinoAtual="/loja" />);
    fireEvent.click(screen.getByText("Loja"), { clientX: 10, clientY: 10 });

    expect(eventosDe("nav_toque_morto")).toHaveLength(0);
    act(() => vi.advanceTimersByTime(500));
    expect(eventosDe("nav_toque_morto")).toHaveLength(1);
  });

  it("nao gera toque morto quando o item leva a outra tela", () => {
    render(<Barra destinoAtual="/loja" />);
    const link = screen.getByText("Loja");
    link.setAttribute("href", "/missoes");

    fireEvent.click(link, { clientX: 10, clientY: 10 });
    act(() => vi.advanceTimersByTime(500));

    expect(eventosDe("nav_toque_morto")).toHaveLength(0);
  });
});
