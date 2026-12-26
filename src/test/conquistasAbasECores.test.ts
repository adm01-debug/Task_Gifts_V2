import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const texto = readFileSync(resolve(__dirname, "../components/BehavioralBadgesWidget.tsx"), "utf8");

describe("medalhas de comportamento em Conquistas", () => {
  const lista = texto.slice(texto.indexOf("<TabsList"), texto.indexOf("</TabsList>"));

  it("a barra de abas nao vira grade de duas colunas fixas", () => {
    expect(lista).not.toContain("grid-cols-");
  });

  it("o rotulo da aba nao recebe espacamento extra entre letras", () => {
    expect(lista).not.toContain("tracking-wider");
  });

  it("a raridade usa tokens do tema, sem cor crua", () => {
    const bloco = texto.slice(texto.indexOf("const rarityColors"), texto.indexOf("};", texto.indexOf("const rarityColors")));
    for (const crua of ["slate-", "cyan-", "indigo-"]) {
      expect(bloco).not.toContain(crua);
    }
    for (const token of ["bg-muted", "text-info", "text-primary", "text-gold"]) {
      expect(bloco).toContain(token);
    }
  });
});
