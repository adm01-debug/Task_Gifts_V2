import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";

/**
 * Etapa 140: todo "fechar" de Dialog/Sheet/Drawer tem nome em PT-BR e alvo de
 * toque de pelo menos 24x24 (WCAG 2.5.8) mesmo com mouse, nao so no celular.
 */

const raiz = process.cwd() + "/src";

function varrer(dir: string, saida: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      if (nome === "test" || nome === "stories") continue;
      varrer(caminho, saida);
    } else if (/\.tsx$/.test(nome)) {
      saida.push(caminho);
    }
  }
  return saida;
}

describe("fechar de dialogs e sheets", () => {
  it("Dialog expõe botão com nome 'Fechar' e área mínima de 24px", () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resgatar brinde</DialogTitle>
          </DialogHeader>
        </DialogContent>
      </Dialog>,
    );
    const fechar = screen.getByRole("button", { name: "Fechar" });
    expect(fechar.className).toMatch(/min-h-8/);
    expect(fechar.className).toMatch(/min-w-8/);
    expect(fechar.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("Sheet expõe botão com nome 'Fechar'", () => {
    render(
      <Sheet open>
        <SheetContent>Conteúdo</SheetContent>
      </Sheet>,
    );
    expect(screen.getByRole("button", { name: "Fechar" })).toBeTruthy();
  });
});

describe("sem 'Close' em inglês e sem fechar sem nome", () => {
  it("nenhum arquivo usa o rótulo Close", () => {
    const culpados = varrer(raiz).filter((arquivo) =>
      /\bsr-only\s*>\s*Close\s*</.test(readFileSync(arquivo, "utf8")),
    );
    expect(culpados).toEqual([]);
  });

  it("quem usa <CloseButton> não passa aria-label vazio", () => {
    const culpados = varrer(raiz).filter((arquivo) =>
      /<CloseButton[^>]*aria-label=""\s*\/?>/.test(readFileSync(arquivo, "utf8")),
    );
    expect(culpados).toEqual([]);
  });

  it("o botão de filtros da busca global tem nome e estado", () => {
    const fonte = readFileSync(join(raiz, "components/GlobalSearch.tsx"), "utf8");
    expect(fonte).toMatch(/aria-label="Filtros"/);
    expect(fonte).toMatch(/aria-expanded=\{showFilters\}/);
  });
});
