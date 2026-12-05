import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 141: com zoom 200% ou viewport baixo, o cabecalho fixo nao pode
 * esconder o elemento focado nem comer a tela. A garantia tem duas partes:
 * scroll-padding no html (ancora e foco) e cabecalho fixo desligado quando a
 * altura da viewport e menor que 500px (celular deitado / zoom alto).
 */

const raiz = process.cwd() + "/src";
const css = readFileSync(join(raiz, "index.css"), "utf8");

describe("cabecalho fixo e foco", () => {
  it("html tem scroll-padding-top e os alvos tem scroll-margin", () => {
    expect(css).toMatch(/html\s*\{\s*scroll-padding-top:\s*[\d.]+rem/);
    expect(css).toMatch(/\[id\]\s*\{\s*scroll-margin-top:\s*[\d.]+rem/);
  });

  it("no celular o padding diminui junto com o MobileHeader de 56px", () => {
    expect(css).toMatch(/max-width:\s*640px[\s\S]*?scroll-padding-top:\s*4\.5rem/);
  });

  it("viewport baixo desliga o cabecalho fixo", () => {
    expect(css).toMatch(/max-height:\s*500px[\s\S]*?header\[data-fixo\][\s\S]*?position:\s*static/);
  });

  it("MobileHeader e PageShell marcam o cabecalho como fixo", () => {
    expect(readFileSync(join(raiz, "components/MobileHeader.tsx"), "utf8")).toMatch(/<header data-fixo/);
    expect(readFileSync(join(raiz, "components/navigation/PageShell.tsx"), "utf8")).toMatch(
      /data-fixo=\{!isMobile && compacto \? "true" : undefined\}/,
    );
  });
});
