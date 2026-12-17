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

  it("nao mistura caixa-alta, italico e peso black no card da loja (etapa 110)", () => {
    const card = fs.readFileSync(path.join(RAIZ, "src/components/shop/RewardCard.tsx"), "utf-8");
    // Titulo e descricao do produto usam os degraus "titulo de card" e "corpo".
    expect(card).toMatch(/<h3 className="text-lg font-semibold[^"]*"/);
    expect(card).toMatch(/<p className="text-sm text-muted-foreground[^"]*"/);
    // O unico texto em caixa-alta do card e o eyebrow curto de categoria.
    const caixaAlta = card.match(/className="[^"]*uppercase[^"]*"/g) ?? [];
    expect(caixaAlta).toHaveLength(3);
    expect(card).not.toMatch(/h3 className="[^"]*(font-black|italic|uppercase)/);
    expect(card).not.toMatch(/<p className="[^"]*(font-black|italic|uppercase)/);
  });

  it("missao diaria em texto normal, sem caixa-alta de maquina (etapa 110)", () => {
    const missoes = fs.readFileSync(path.join(RAIZ, "src/components/DailyQuests.tsx"), "utf-8");
    expect(missoes).toContain("Missões de combate");
    expect(missoes).not.toMatch(/DAILY_OBJECTIVES_ACTIVE|_REMAINING|Sync Status|COMPLETED/);
  });

  it("declara os tokens text-caption e text-label em rem", () => {
    const config = fs.readFileSync(path.join(RAIZ, "tailwind.config.ts"), "utf-8");
    expect(config).toMatch(/caption:\s*\[\s*"0\.75rem"/);
    expect(config).toMatch(/label:\s*\[\s*"0\.75rem"/);
  });
});
