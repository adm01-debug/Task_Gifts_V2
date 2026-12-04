import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
}));

import { BackLink } from "@/components/navigation/BackLink";

describe("BackLink", () => {
  it("nomeia o destino no rotulo e no aria-label", () => {
    render(
      <MemoryRouter initialEntries={["/admin/webhooks"]}>
        <BackLink to="/admin" label="Painel Admin" />
      </MemoryRouter>
    );
    const link = screen.getByRole("link", { name: /voltar para painel admin/i });
    expect(link.getAttribute("href")).toBe("/admin");
    // Alvo de toque de pelo menos 44px (SC 2.5.8).
    expect(link.className).toContain("min-h-11");
  });

  it("sem label usa o rotulo do manifesto para o destino", () => {
    render(
      <MemoryRouter initialEntries={["/admin/webhooks"]}>
        <BackLink to="/admin/webhooks" />
      </MemoryRouter>
    );
    expect(screen.getByRole("link", { name: /voltar para webhooks/i })).toBeTruthy();
  });

  it("sem destino usa o pai da tela atual segundo o manifesto", () => {
    render(
      <MemoryRouter initialEntries={["/admin/webhooks/new"]}>
        <BackLink />
      </MemoryRouter>
    );
    const link = screen.getByRole("link", { name: /voltar para webhooks/i });
    expect(link.getAttribute("href")).toBe("/admin/webhooks");
  });

  it("navega para o destino quando nao ha historico anterior", () => {
    function Destino() {
      return <p>destino</p>;
    }
    function Origem() {
      return <BackLink to="/destino" label="destino" />;
    }
    render(
      <MemoryRouter initialEntries={["/origem"]}>
        <Routes>
          <Route path="/origem" element={<Origem />} />
          <Route path="/destino" element={<Destino />} />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole("link", { name: /voltar para destino/i }));
    expect(screen.getByText("destino")).toBeTruthy();
  });

  it("o Voltar nativo do navegador retorna a pagina anterior", () => {
    function Pagina({ texto, proxima }: { texto: string; proxima?: string }) {
      const navigate = useNavigate();
      return (
        <div>
          <p>{texto}</p>
          {proxima && <button onClick={() => navigate(proxima)}>ir</button>}
        </div>
      );
    }
    render(
      <MemoryRouter initialEntries={["/a"]}>
        <Routes>
          <Route path="/a" element={<Pagina texto="pagina A" proxima="/b" />} />
          <Route path="/b" element={<Pagina texto="pagina B" />} />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByText("ir"));
    expect(screen.getByText("pagina B")).toBeTruthy();
  });

  it("nenhuma pagina tem seta + texto Voltar escritos a mao", () => {
    const raiz = resolve(__dirname, "../..");
    const pastaPaginas = join(raiz, "src/pages");
    const infratores = readdirSync(pastaPaginas)
      .filter((nome) => nome.endsWith(".tsx"))
      .filter((nome) => {
        const conteudo = readFileSync(join(pastaPaginas, nome), "utf8");
        // <ArrowLeft ... /> seguido de texto "Voltar" em ate duas linhas.
        return /<ArrowLeft[^>]*\/>\s*\n?\s*(<span[^>]*>)?\s*Voltar/i.test(conteudo);
      });
    // Excecoes justificadas: DailyQuiz usa a seta como "cancelar a sessao do
    // quiz"; NotFound usa <button> porque depende do historico (canGoBack);
    // QuestBuilder usa o mesmo botao na tela de erro de carregamento.
    const excecoes = ["DailyQuiz.tsx", "NotFound.tsx", "QuestBuilder.tsx"];
    expect(infratores.filter((n) => !excecoes.includes(n))).toEqual([]);
  });

  it("SeasonalEventDetail renderiza o BackLink", () => {
    const pagina = readFileSync(resolve(__dirname, "../pages/SeasonalEventDetail.tsx"), "utf8");
    expect(pagina).toContain("<BackLink");
  });
});
