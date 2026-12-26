import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// A barra de abas base (src/components/ui/tabs.tsx) rola na horizontal quando
// as abas não cabem. Um className com `flex` (display) ou `flex-wrap` na tela
// sobrepõe essa base e as abas passam a quebrar em várias linhas.
const TELAS = [
  "src/pages/PredictionAdminPage.tsx",
];

const LIXO = /\b(flex|flex-wrap|flex-nowrap)\b/;

describe("barras de abas roláveis", () => {
  it.each(TELAS)("%s não sobrepõe o comportamento de rolagem", (arquivo) => {
    const texto = readFileSync(resolve(process.cwd(), arquivo), "utf-8");
    const barras = [...texto.matchAll(/<TabsList\b[^>]*className=\{?"([^"]*)"/g)];
    expect(barras.length).toBeGreaterThan(0);
    for (const [, classes] of barras) {
      const quebra = classes.split(/\s+/).filter((c) => LIXO.test(c));
      expect(quebra, `${arquivo}: remova ${quebra.join(", ")}`).toEqual([]);
    }
  });
});
