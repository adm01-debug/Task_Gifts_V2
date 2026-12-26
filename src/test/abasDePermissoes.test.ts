import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const texto = readFileSync(resolve(__dirname, "../pages/PermissionsAdmin.tsx"), "utf8");

describe("abas da tela de permissoes", () => {
  const lista = texto.slice(texto.indexOf("<TabsList"), texto.indexOf("</TabsList>"));

  it("a barra nao vira grade de duas colunas fixas", () => {
    expect(lista).not.toContain("grid-cols-");
    expect(lista).not.toContain('className="grid');
  });

  it("a barra continua ocupando a largura e rolando quando faltar espaco", () => {
    expect(lista).toContain('className="w-full max-w-md"');
  });
});
