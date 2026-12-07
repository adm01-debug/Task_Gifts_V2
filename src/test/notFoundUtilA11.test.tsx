import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NotFound from "@/pages/NotFound";

/**
 * Anexo A11: 404 util — titulo com sentido (h1), <main>, foco no conteudo e
 * saida que nao joga a pessoa para fora do app.
 */

const montar = (rota = "/relatorio-que-nao-existe") =>
  render(
    <MemoryRouter initialEntries={[rota]}>
      <NotFound />
    </MemoryRouter>,
  );

describe("404 util (A11)", () => {
  it("tem um h1 com sentido e um main", () => {
    montar();
    const titulo = screen.getByRole("heading", { level: 1 });
    expect(titulo.textContent).toContain("nao encontrada");
    expect(document.querySelector("main#main-content")).not.toBeNull();
  });

  it("o foco vai para o conteudo novo", () => {
    montar();
    expect(document.activeElement?.id).toBe("main-content");
  });

  it("oferece voltar sem sair do app", () => {
    montar();
    const links = screen.getAllByRole("link");
    expect(links.length).toBeGreaterThan(0);
    expect(links.every((link) => link.getAttribute("href")?.startsWith("/"))).toBe(true);
  });

  it("mantem erro de estado sem duplicar o h1", () => {
    montar();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
});
