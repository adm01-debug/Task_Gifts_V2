import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const loja = readFileSync(resolve(__dirname, "../pages/Shop.tsx"), "utf8");

describe("topo da loja compacto (E100)", () => {
  it("a faixa de saldo perde a moldura escura e o brilho giratório", () => {
    expect(loja).not.toContain("rounded-[2.5rem]");
    expect(loja).not.toContain("rounded-[2.4rem]");
    expect(loja).not.toContain("from-[#1a1c2c]");
    expect(loja).toContain('className="mb-6 relative overflow-hidden rounded-lg border border-border bg-card shadow-sm"');
    expect(loja).toContain('className="relative flex flex-col md:flex-row items-center justify-between gap-4 p-4 md:p-6"');
  });

  it("o ícone da moeda cabe em 40 px e o botão não tem altura própria", () => {
    expect(loja).toContain('className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-warning/15"');
    expect(loja).toContain('<Coins className="h-5 w-5 text-warning-strong" />');
    expect(loja).not.toContain("h-14 px-8 rounded-2xl border-border");
    expect(loja).toContain('className="w-full sm:w-auto"');
  });

  it("abas em 40 px, sem o selo de filtro que não fazia nada", () => {
    expect(loja).not.toContain('TabsList className="h-16');
    expect(loja).not.toContain("Filtro ativo");
    expect(loja).toContain('<TabsList className="h-10 p-1">');
    expect(loja.match(/className="h-8 min-h-11 px-4 gap-2"/g)?.length ?? 0).toBe(3);
  });
});