import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const raiz = path.resolve(process.cwd());
const tailwind = readFileSync(path.resolve(raiz, "tailwind.config.ts"), "utf8");
const css = readFileSync(path.resolve(raiz, "src/styles/accessibility.css"), "utf8");

function arquivos(dir: string, saida: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) arquivos(completo, saida);
    else if (/\.(ts|tsx)$/.test(e.name)) saida.push(completo);
  }
  return saida;
}

describe("piso de fonte de 12px (etapa 109)", () => {
  it("nenhum arquivo usa text-[Npx] abaixo de 12px", () => {
    const ofensores = arquivos(path.resolve(raiz, "src")).flatMap((arquivo) =>
      readFileSync(arquivo, "utf8")
        .split("\n")
        .map((linha, i) => ({ linha, numero: i + 1 }))
        .filter(({ linha }) => [...linha.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)].some((m) => Number(m[1]) < 12))
        .map(({ numero, linha }) => `${path.relative(raiz, arquivo)}:${numero} ${linha.trim().slice(0, 120)}`),
    );

    expect(ofensores).toEqual([]);
  });

  it("escala tipográfica é em rem e cresce com a fonte maior", () => {
    expect(tailwind).toMatch(/caption:\s*\["0\.75rem"/);
    // O alias existe, mas segue o piso: 0,75rem. A etapa 145 ja havia subido
    // o menor token para 12px e regredir para 0,6875rem contrariaria a regra
    // que este proprio teste protege.
    expect(tailwind).toMatch(/"caption-xs":\s*\["0\.75rem"/);
    expect(css).toMatch(/\.font-larger\s*\{[^}]*font-size:\s*125%/);
  });
});
