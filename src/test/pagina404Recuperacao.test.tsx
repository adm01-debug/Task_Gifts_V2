import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import NotFound from "@/pages/NotFound";
import { rotaSemelhante, rotasSemelhantes } from "@/lib/rotaSemelhante";
import { tituloDaRota } from "@/lib/routes";

/**
 * Etapa 46 do plano de UX: o 404 tem caminho de recuperacao - mostra o
 * endereco pedido, sugere rotas parecidas, oferece Voltar (quando ha
 * historico interno) e busca pre-preenchida com o ultimo trecho do link.
 */

vi.mock("@/hooks/useHaptics", () => {
  const haptics = { buttonPress: vi.fn(), trigger: vi.fn(), triggerHaptic: vi.fn() };
  return { ...haptics, useHapticFeedback: () => haptics, useHaptics: () => haptics };
});

vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));

function Sonda() {
  const location = useLocation();
  return <output data-testid="url">{location.pathname + location.search}</output>;
}

function montar(entradas: string[]) {
  return render(
    <MemoryRouter initialEntries={entradas}>
      <Sonda />
      <Routes>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.history.replaceState({}, "", "/");
});

describe("404 com recuperacao", () => {
  it("mostra o caminho pedido e as rotas parecidas", () => {
    montar(["/loja-admin"]);
    expect(screen.getAllByText("/loja-admin").length).toBeGreaterThan(0);
    expect(screen.getByTestId("sugestoes-de-rota")).toHaveTextContent("Administrar Loja");
  });

  it("mostra ate tres sugestoes para um link antigo de loja", () => {
    const sugestoes = rotasSemelhantes("/loja/historico", 3);
    expect(sugestoes.length).toBeGreaterThan(0);
    expect(sugestoes.length).toBeLessThanOrEqual(3);
    expect(sugestoes.some((s) => s.path === "/loja")).toBe(true);
  });

  it("'Buscar o que eu queria' abre a busca com o ultimo trecho pre-preenchido", () => {
    montar(["/campanhas-vendas"]);
    fireEvent.click(screen.getByRole("button", { name: /buscar o que eu queria/i }));
    expect(screen.getByTestId("url")).toHaveTextContent("/?busca=campanhas%20vendas");
  });

  it("aplica o titulo de aba da pagina nao encontrada", () => {
    expect(tituloDaRota("/xyz", "Página não encontrada")).toMatch(/não encontrada/i);
  });

  it("sem historico interno nao mostra o Voltar", () => {
    montar(["/resgates"]);
    expect(screen.queryByRole("button", { name: /^voltar$/i })).toBeNull();
    expect(screen.getByRole("link", { name: /ir para o dashboard/i })).toBeInTheDocument();
  });
});
