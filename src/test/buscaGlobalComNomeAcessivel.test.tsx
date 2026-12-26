import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { CommandDialog, CommandInput, CommandList } from "@/components/ui/command";

/**
 * O diálogo da busca global (Ctrl/Cmd+K) abria sem nome acessível.
 *
 * `CommandDialog` nunca renderizava `DialogTitle` nem `aria-label`, e nenhum
 * dos dois consumidores supria isso — o nó com `role="dialog"` saía com
 * `aria-labelledby` e `aria-label` nulos. Leitor de tela anunciava só "diálogo"
 * e caía num campo de texto, sem dizer que aquilo é a busca do app. É a única
 * entrada de busca global do produto (a lupa do cabeçalho mobile abre o mesmo
 * diálogo). WCAG 4.1.2.
 */

const fonte = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf-8");

function abrir(props: { label?: string; description?: string } = {}) {
  render(
    <CommandDialog open {...props}>
      <CommandInput placeholder="Buscar..." />
      <CommandList />
    </CommandDialog>,
  );
  return screen.getByRole("dialog");
}

describe("busca global tem nome acessível", () => {
  it("usa o rótulo recebido como nome do diálogo", () => {
    const dialogo = abrir({ label: "Buscar no Task Gifts" });

    // accessible name via aria-labelledby → o DialogTitle sr-only.
    expect(dialogo).toHaveAccessibleName("Buscar no Task Gifts");
  });

  it("sem rótulo ainda assim tem nome — nunca volta ao estado anterior", () => {
    const dialogo = abrir();

    expect(dialogo).toHaveAccessibleName("Busca");
    expect(dialogo.getAttribute("aria-labelledby")).toBeTruthy();
  });

  it("descreve o que dá para fazer lá dentro", () => {
    const dialogo = abrir({
      label: "Buscar",
      description: "Busque trilhas, missoes e pessoas.",
    });

    expect(dialogo).toHaveAccessibleDescription("Busque trilhas, missoes e pessoas.");
  });

  it("o título fica só para o leitor de tela (a lupa e o placeholder já aparecem)", () => {
    abrir({ label: "Buscar no Task Gifts" });

    const titulo = screen.getByText("Buscar no Task Gifts");
    expect(titulo.className).toContain("sr-only");
  });

  it("os dois consumidores passam rótulo próprio", () => {
    // Se um deles voltar a abrir o CommandDialog sem `label`, cai no genérico
    // "Busca" — que já é melhor que nada, mas não diz de qual busca se trata.
    expect(fonte("src/components/GlobalSearch.tsx")).toContain('label="Buscar no Task Gifts"');
    expect(fonte("src/components/CommandPalette.tsx")).toContain('label="Comandos e navegacao"');
  });
});
