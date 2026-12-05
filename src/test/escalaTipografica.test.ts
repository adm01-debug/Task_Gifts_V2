import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

// Etapa 87 do PLANO-200-ETAPAS: piso tipografico de 12px em rem.
const RAIZ = path.resolve(__dirname, "..", "..");

function arquivos(dir: string, saida: string[] = []): string[] {
  for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) arquivos(rel, saida);
    else if (/\.(ts|tsx)$/.test(e.name)) saida.push(rel);
  }
  return saida;
}

describe("escala tipografica", () => {
  it("nao usa fontes de 8 a 11px em nenhum componente", () => {
    const infratores = arquivos("src").filter((rel) =>
      /text-\[(8|9|10|11)px\]/.test(fs.readFileSync(path.join(RAIZ, rel), "utf-8")),
    );
    expect(infratores).toEqual([]);
  });

  it("declara os tokens text-caption e text-label em rem", () => {
    const config = fs.readFileSync(path.join(RAIZ, "tailwind.config.ts"), "utf-8");
    expect(config).toMatch(/caption:\s*\[\s*"0\.75rem"/);
    expect(config).toMatch(/label:\s*\[\s*"0\.75rem"/);
  });
});
