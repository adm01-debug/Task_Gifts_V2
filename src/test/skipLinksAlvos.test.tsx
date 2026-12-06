import { describe, it, expect, beforeAll, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { render, screen, fireEvent } from "@testing-library/react";
import { SkipLinks } from "@/components/accessibility/SkipLinks";

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe("skip links", () => {
  it("o link de conteudo leva o foco para o <main id=main-content>", () => {
    render(
      <>
        <SkipLinks />
        <main id="main-content" tabIndex={-1}>
          conteudo
        </main>
      </>,
    );

    const link = screen.getByRole("link", { name: /conteúdo principal/i });
    fireEvent.click(link);

    expect(document.activeElement).toBe(document.getElementById("main-content"));
  });

  it("nao anuncia busca quando nenhuma tela tem campo de busca persistente", () => {
    render(<SkipLinks />);
    expect(screen.queryByRole("link", { name: /busca/i })).toBeNull();
  });

  it("aceita o alvo de navegacao do celular", () => {
    render(
      <>
        <SkipLinks
          links={[
            { id: "skip-main", label: "Ir para conteúdo principal", target: "#main-content" },
            { id: "skip-nav", label: "Ir para navegação", target: "#mobile-nav" },
          ]}
        />
        <nav id="mobile-nav" aria-label="Navegação principal" />
      </>,
    );

    fireEvent.click(screen.getByRole("link", { name: /navegação/i }));
    expect(document.activeElement).toBe(document.getElementById("mobile-nav"));
  });

  it("o campo de busca do GlobalSearch tem o id usado pelos atalhos", () => {
    const fonte = fs.readFileSync(
      path.join(process.cwd(), "src", "components", "GlobalSearch.tsx"),
      "utf-8",
    );
    expect(fonte).toContain('id="search-input"');
  });
});
