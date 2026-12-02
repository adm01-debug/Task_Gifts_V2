import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guarda contra link para rota que não existe: a SPA reescreve tudo para
 * index.html, então um caminho errado não dá 404 de servidor — o usuário cai na
 * tela de "página não encontrada" do app sem nenhum aviso em build ou teste.
 */
const raiz = resolve(__dirname, "../..");
const app = readFileSync(join(raiz, "src/App.tsx"), "utf8");
const registradas = [...app.matchAll(/path="([^"]+)"/g)]
  .map((m) => m[1])
  // O catch-all do 404 casa com tudo: se entrasse na lista, qualquer rota
  // inexistente passaria no teste e a guarda não valeria nada.
  .filter((p) => p !== "*");

function registrada(rota: string): boolean {
  if (registradas.includes(rota)) return true;
  return registradas.some((p) => {
    if (!p.includes(":") && !p.includes("*")) return false;
    const rx = new RegExp(`^${p.replace(/:[A-Za-z0-9_]+/g, "[^/]+").replace(/\*/g, ".*")}$`);
    return rx.test(rota);
  });
}

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      return nome === "stories" || nome === "test" || nome === "tests" ? [] : arquivos(caminho);
    }
    return /\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

const padrao = /(?:to=|navigate\(|route:\s*|href:\s*|path:\s*)["'](\/[^"'`${}]*)["']/g;

describe("rotas referenciadas no código", () => {
  it("todo link/navigate literal aponta para uma rota registrada em App.tsx", () => {
    const quebradas: string[] = [];
    for (const arquivo of arquivos(join(raiz, "src"))) {
      const linhas = readFileSync(arquivo, "utf8").split("\n");
      linhas.forEach((linha, i) => {
        for (const m of linha.matchAll(padrao)) {
          const bruta = m[1];
          if (bruta === "/" || bruta.startsWith("//")) continue;
          const base = bruta.split(/[?#]/)[0].replace(/\/$/, "") || "/";
          if (!registrada(base)) {
            quebradas.push(`${arquivo.replace(`${raiz}/`, "")}:${i + 1} -> ${base}`);
          }
        }
      });
    }
    expect(quebradas).toEqual([]);
  });

  it("as chaves do mapa de SEO são rotas registradas", () => {
    const seo = readFileSync(join(raiz, "src/hooks/useSEO.ts"), "utf8");
    const bloco = seo.slice(seo.indexOf("{"), seo.indexOf("export function") >>> 0 || undefined);
    const chaves = [...bloco.matchAll(/^\s{2}'(\/[^']*)':\s*\{/gm)].map((m) => m[1]);
    expect(chaves.length).toBeGreaterThan(5);
    expect(chaves.filter((c) => !registrada(c))).toEqual([]);
  });
});
