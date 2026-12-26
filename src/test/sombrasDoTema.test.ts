import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Guarda das classes de sombra.
 *
 * O tema (`tailwind.config.ts`, bloco `boxShadow`) so conhece `xs`, `sm`, `md`,
 * `lg`, `xl`, `glow-primary`, `glow-secondary`, `glow-success` e `none`. As
 * classes `shadow-glow`, `shadow-glow-sm`, `shadow-glow-warning`,
 * `shadow-glow-accent`, `drop-shadow-glow-*` e `text-shadow-glow-*` nunca
 * geraram CSS — o efeito escrito na tela simplesmente nao acontecia, e nada
 * avisava. Antes deste teste eram 86 usos mortos em 34 arquivos.
 */
const ARQUIVOS_DE_ESTILO = /\.(css)$/;
const EXTENSOES = /\.(tsx?|jsx?|css)$/;
const IGNORAR = /node_modules|dist|storybook-static|\.test\.|src\/test\//;

/** Classes aceitas: as do tema e as do proprio Tailwind. */
const DO_TEMA = new Set(["xs", "sm", "md", "lg", "xl", "glow-primary", "glow-secondary", "glow-success", "none"]);
const ESCALA_DO_TAILWIND = new Set(["2xl", "inner", "inherit", "current", "transparent"]);
const DO_TAILWIND = /^(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white)(-\d{2,3})?(\/\d{1,3})?$/;

/** Classes `.shadow-*` declaradas em `src/index.css` (utilitarios proprios). */
function sombrasDoCss(css: string): Set<string> {
  const nomes = new Set<string>();
  for (const m of css.matchAll(/\.((?:shadow|drop-shadow)-[a-z0-9-]+)\s*\{/g)) nomes.add(m[1]);
  return nomes;
}

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return EXTENSOES.test(nome) && !IGNORAR.test(caminho) ? [caminho] : [];
  });
}

/** Tokens `shadow-*` do texto que nao sao do tema nem da paleta do Tailwind. */
function sombrasMortas(texto: string): string[] {
  const achados = new Set<string>();
  for (const m of texto.matchAll(/\bshadow-([a-z0-9-]+)/g)) {
    const nome = m[1].replace(/\/.*$/, "");
    if (DO_TEMA.has(nome) || ESCALA_DO_TAILWIND.has(nome) || DO_TAILWIND.test(nome) || CSS.has(`shadow-${nome}`)) continue;
    // `shadow-[...]` e sombra arbitraria: o Tailwind gera, nao e morta.
    if (nome.startsWith("[")) continue;
    achados.add(`shadow-${nome}`);
  }
  for (const m of texto.matchAll(/\b(?:drop-shadow|text-shadow)-([a-z0-9-]+)/g)) {
    const nome = m[1];
    if (/^(sm|md|lg|xl|2xl|none|\[)/.test(nome) || CSS.has(`drop-shadow-${nome}`)) continue;
    achados.add(`drop-shadow-${nome}`);
  }
  return [...achados];
}

const CSS = sombrasDoCss(readFileSync("src/index.css", "utf-8"));

describe("sombras usadas contra sombras do tema", () => {
  it("o tema declara as sombras de brilho", () => {
    const config = readFileSync("tailwind.config.ts", "utf-8");
    expect(config).toMatch(/boxShadow:/);
    for (const chave of ["xs", "sm", "md", "lg", "xl", "none"]) expect(config).toMatch(new RegExp(`'${chave}':`));
    for (const chave of ["glow-primary", "glow-secondary", "glow-success"]) expect(config).toContain(chave);
  });

  it("nenhum arquivo usa sombra que o tema nao gera", () => {
    const mortas = new Map<string, string[]>();
    for (const caminho of arquivos("src")) {
      // O CSS declara as classes; ele nao as aplica em elemento nenhum.
      if (ARQUIVOS_DE_ESTILO.test(caminho)) continue;
      const achados = sombrasMortas(readFileSync(caminho, "utf-8"));
      if (achados.length) mortas.set(caminho, achados);
    }
    expect([...mortas.entries()]).toEqual([]);
  });

  it("o CSS proprio conta como existente", () => {
    expect([...CSS]).toEqual(expect.arrayContaining(["shadow-elevated", "shadow-elevated-lg", "shadow-elevated-xl"]));
  });

  it("o detector acusa uma sombra fora do tema", () => {
    expect(sombrasMortas('className="shadow-glow-sm"')).toEqual(["shadow-glow-sm"]);
    expect(sombrasMortas('className="shadow-glow-primary"')).toEqual([]);
    expect(sombrasMortas('className="shadow-slate-500/40"')).toEqual([]);
  });
});
