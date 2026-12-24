import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const pagina = readFileSync(resolve(__dirname, "../pages/TrailDetail.tsx"), "utf8");

describe("topo do detalhe da trilha (E099)", () => {
  it("não repete título, emblema gigante nem porcentagem em três lugares", () => {
    expect(pagina).not.toContain('text-8xl');
    expect(pagina).not.toContain('p-8 md:p-10');
    expect(pagina).not.toContain('text-3xl font-black');
    expect(pagina).not.toMatch(/<h2 className="text-2xl md:text-3xl[^"]*">\{trail\.title\}<\/h2>/);
  });

  it("topo cabe em menos altura", () => {
    expect(pagina).toContain('<div className="relative p-6">');
    expect(pagina).toContain('className="text-corpo text-muted-foreground max-w-2xl mb-4 leading-relaxed"');
  });

  it("ícones e botão de inscrição perdem o exagero", () => {
    expect(pagina).not.toContain('w-24 h-24');
    expect(pagina).not.toContain('h-14 text-lg');
    expect(pagina).toContain('<Award className="h-12 w-12 text-success" />');
    expect(pagina).toContain('<p className="text-metrica">{completedModules}/{totalModules}</p>');
  });
});