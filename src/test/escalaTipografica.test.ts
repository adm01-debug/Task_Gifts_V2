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

  it("declara os 7 papeis de texto como token (E063 do PLANO-150)", () => {
    const config = fs.readFileSync(path.join(RAIZ, "tailwind.config.ts"), "utf-8");
    // tamanho / entrelinha / peso, conforme a secao 2 do PADRAO
    expect(config).toMatch(/titulo:\s*\["1\.5rem",\s*\{\s*lineHeight:\s*"2rem",\s*fontWeight:\s*"700"/);
    expect(config).toMatch(/secao:\s*\["1\.125rem",\s*\{\s*lineHeight:\s*"1\.5rem",\s*fontWeight:\s*"600"/);
    expect(config).toMatch(/bloco:\s*\["1rem",\s*\{\s*lineHeight:\s*"1\.5rem",\s*fontWeight:\s*"600"/);
    expect(config).toMatch(/corpo:\s*\["0\.875rem",\s*\{\s*lineHeight:\s*"1\.25rem"/);
    expect(config).toMatch(/metrica:\s*\["1\.75rem",\s*\{\s*lineHeight:\s*"2rem",\s*fontWeight:\s*"700"/);
    expect(config).toMatch(/leitura:\s*\["1rem",\s*\{\s*lineHeight:\s*"1\.625rem"/);
    expect(config).toMatch(/vitrine:\s*\["2\.25rem",\s*\{\s*lineHeight:\s*"2\.5rem",\s*fontWeight:\s*"700"/);
  });

  it("cn nao descarta a cor quando um papel de texto vem antes", async () => {
    const { cn } = await import("@/lib/utils");
    // Sem registrar o papel no tailwind-merge, `text-corpo` e `text-primary`
    // seriam lidos como dois tamanhos de texto e a cor sumiria.
    for (const papel of ["titulo", "secao", "bloco", "corpo", "metrica", "leitura", "vitrine"]) {
      expect(cn(`text-${papel}`, "text-primary")).toBe(`text-${papel} text-primary`);
    }
  });

  it("declara os tokens text-caption e text-label em rem", () => {
    const config = fs.readFileSync(path.join(RAIZ, "tailwind.config.ts"), "utf-8");
    expect(config).toMatch(/caption:\s*\[\s*"0\.75rem"/);
    expect(config).toMatch(/label:\s*\[\s*"0\.75rem"/);
  });
});

describe("E079: nenhum texto em peso 900", () => {
  it("font-black nao volta as telas", () => {
    const raiz = path.resolve(__dirname, "..", "..", "src");
    const sobras: string[] = [];
    const andar = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (["stories", "test", "__tests__", "node_modules"].includes(e.name)) continue;
          andar(p);
        } else if (e.name.endsWith(".tsx") && fs.readFileSync(p, "utf8").includes("font-black")) {
          sobras.push(path.relative(raiz, p));
        }
      }
    };
    andar(raiz);
    expect(sobras).toEqual([]);
  });
});

describe("E080: espacamento entre letras contido", () => {
  it("tracking-widest, tracking-tighter e tracking arbitrario nao voltam as telas", () => {
    const raiz = path.resolve(__dirname, "..", "..", "src");
    const sobras: string[] = [];
    const andar = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (["stories", "test", "__tests__", "node_modules"].includes(e.name)) continue;
          andar(p);
        } else if (/\.(tsx?|css)$/.test(e.name) && /tracking-(widest|tighter|\[)/.test(fs.readFileSync(p, "utf8"))) {
          sobras.push(path.relative(raiz, p));
        }
      }
    };
    andar(raiz);
    expect(sobras).toEqual([]);
  });
});

describe("E081: so os pesos de fonte que a interface usa", () => {
  it("o index.html nao pede 800 nem 900 e o card usa a fonte de texto", () => {
    const raiz = path.resolve(__dirname, "..", "..");
    const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8");
    expect(html).toContain("Outfit:wght@600;700");
    expect(html).not.toMatch(/Outfit:[^"&]*wght@[^"&]*(800|900)/);
    expect(html).not.toMatch(/Jakarta\+Sans[^"&]*;800/);
    const card = fs.readFileSync(path.join(raiz, "src/components/ui/card.tsx"), "utf8");
    expect(card).not.toContain("font-display");
  });
});
