import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
}));

import { EmptyState } from "@/components/ui/empty-state";

function arquivosTsx(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entrada) => {
    const caminho = join(dir, entrada.name);
    if (entrada.isDirectory()) return arquivosTsx(caminho);
    return /\.tsx$/.test(entrada.name) ? [caminho] : [];
  });
}

describe("EmptyState unico", () => {
  it("nenhum componente escreve vazio de lista fora do ui/empty-state", () => {
    const raiz = resolve(process.cwd(), "src");
    const padrao = />\s*Nenhum[a]?[^<]{0,60}(encontrad|cadastrad)/i;
    const infratores = arquivosTsx(raiz)
      .filter((arquivo) => !arquivo.replace(/\\/g, "/").includes("/ui/empty-state"))
      .filter((arquivo) => padrao.test(readFileSync(arquivo, "utf8")))
      .map((arquivo) => arquivo.slice(raiz.length + 1));
    expect(infratores).toEqual([]);
  });

  it("variante de busca nao encontrada oferece proximo passo", () => {
    const limpar = vi.fn();
    render(
      <MemoryRouter>
        <EmptyState
          variant="no-results"
          title="Nenhum registro com esses filtros"
          action={{ label: "Limpar filtros", onClick: limpar }}
        />
      </MemoryRouter>
    );
    expect(screen.getByRole("button", { name: "Limpar filtros" })).toBeInTheDocument();
  });

  it("variante de erro usa alerta e acao com destino vira link", () => {
    render(
      <MemoryRouter>
        <EmptyState variant="error" title="Nao foi possivel carregar" action={{ label: "Inicio", to: "/" }} />
      </MemoryRouter>
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Inicio" }).getAttribute("href")).toBe("/");
  });
});
