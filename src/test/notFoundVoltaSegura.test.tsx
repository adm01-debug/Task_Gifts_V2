import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import NotFound from "@/pages/NotFound";
import { rotaSemelhante } from "@/lib/rotaSemelhante";

vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
}));

const voltarDisparado = vi.fn();

function EspiaoNavegacao() {
  const navigate = useNavigate();
  return <button onClick={() => { voltarDisparado(); navigate(-1); }}>espiao-voltar</button>;
}

function montar(entradas: string[], indice = entradas.length - 1) {
  return render(
    <MemoryRouter initialEntries={entradas} initialIndex={indice}>
      <Routes>
        <Route path="/x" element={<NotFound />} />
        <Route path="/resgates" element={<NotFound />} />
        <Route path="/inicio" element={<EspiaoNavegacao />} />
        <Route path="/outro" element={<EspiaoNavegacao />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Pagina 404", () => {
  beforeEach(() => { vi.restoreAllMocks(); voltarDisparado.mockClear(); });

  it("sem historico interno nao mostra o botao Voltar", () => {
    montar(["/resgates"]);
    expect(screen.queryByRole("link", { name: /^voltar/i })).toBeNull();
    expect(screen.getByRole("link", { name: /ir para o dashboard/i })).toBeInTheDocument();
  });

  it("mostra o caminho digitado", () => {
    montar(["/resgates"]);
    expect(screen.getByText("/resgates")).toBeInTheDocument();
  });

  it("com historico interno mostra o Voltar e ele sai da pagina", () => {
    const navigateSpy = vi.spyOn(window.history, "back");
    montar(["/inicio", "/outro", "/resgates"]);
    fireEvent.click(screen.getByRole("link", { name: /^voltar/i }));
    // react-router navega pelo history; o que importa e ter saido para -1 em vez do fallback
    expect(screen.queryByText("404")).toBeNull();
    navigateSpy.mockRestore();
  });

  it("sugere a rota parecida quando o link quebrado quase existe", () => {
    expect(rotaSemelhante("/loja-admin")).toEqual({ path: "/loja/admin", label: "Administrar loja" });
    expect(rotaSemelhante("/trail")).toEqual({ path: "/trails", label: "Trilhas" });
    expect(rotaSemelhante("/zzzzzzzzzzzz")).toBeNull();
  });
});
