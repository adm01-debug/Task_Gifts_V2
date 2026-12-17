import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 139: a roleta tinha 320px fixos e estourava a tela em celulares de
 * 320-360px (a pagina ja tem padding). O desenho agora escala pelo viewBox.
 * Etapa 155: robots.txt sem `Sitemap:` e `sitemap.xml` inexistente — os
 * buscadores so descobriam as rotas publicas por acidente.
 */
const ler = (...partes: string[]) => readFileSync(path.resolve(process.cwd(), ...partes), "utf8");

describe("roleta escala no espaco disponivel (etapa 139)", () => {
  const fonte = ler("src", "components", "luckywheel", "LuckyWheel.tsx");

  it("nao fixa largura/altura em px no container nem no svg", () => {
    expect(fonte).not.toMatch(/style=\{\{\s*width:\s*SIZE/);
    expect(fonte).not.toContain("h-[320px] w-[320px]");
    expect(fonte).toContain('width="100%"');
    expect(fonte).toContain("aspect-square");
  });

  it("mantem o viewBox com o sistema de coordenadas dos setores", () => {
    expect(fonte).toMatch(/viewBox=\{`0 0 \$\{SIZE\} \$\{SIZE\}`\}/);
  });
});

describe("descoberta das rotas publicas (etapa 155)", () => {
  const sitemap = ler("public", "sitemap.xml");
  const robots = ler("public", "robots.txt");

  it("publica um sitemap.xml com as rotas abertas", () => {
    expect(existsSync(path.resolve(process.cwd(), "public", "sitemap.xml"))).toBe(true);
    expect(sitemap).toContain("<urlset");
    expect(sitemap).toContain("/verificar");
    // Login e reset sao noindex: nao podem aparecer no indice.
    expect(sitemap).not.toContain("/auth");
  });

  it("robots.txt aponta para o sitemap e fecha as areas sensiveis", () => {
    expect(robots).toMatch(/^Sitemap: https:\/\/.+\/sitemap\.xml$/m);
    expect(robots).toContain("Disallow: /reset-password");
    expect(robots).toContain("Disallow: /auth");
  });
});
