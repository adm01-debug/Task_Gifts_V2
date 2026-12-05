import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { estiloDaSerie } from "@/hooks/useChartColors";

const raiz = path.resolve(process.cwd(), "src");
const css = readFileSync(path.resolve(raiz, "index.css"), "utf8");

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const p = path.join(dir, nome);
    return statSync(p).isDirectory() ? arquivos(p) : /\.tsx?$/.test(nome) ? [p] : [];
  });
}

function bloco(seletor: string): Record<string, string> {
  const abre = css.indexOf(`\n  ${seletor} {`) >= 0 ? css.indexOf(`\n  ${seletor} {`) : css.indexOf(`${seletor} {`);
  const corpo = css.slice(abre, css.indexOf("}", abre));
  const tokens: Record<string, string> = {};
  for (const m of corpo.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/g)) {
    tokens[m[1]] = `${m[2]} ${m[3]}% ${m[4]}%`;
  }
  return tokens;
}

function luminancia(hsl: string): number {
  const [h, s, l] = hsl.split(" ").map((n) => parseFloat(n));
  const sat = s / 100;
  const luz = l / 100;
  const c = (1 - Math.abs(2 * luz - 1)) * sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = luz - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const canal = (v: number) => {
    const srgb = v + m;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

function contraste(a: string, b: string): number {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

function matiz(hsl: string): number {
  return parseFloat(hsl.split(" ")[0]);
}

describe("paleta unica de graficos (etapa 107)", () => {
  it("nenhum grafico usa cor fixa em stroke/fill", () => {
    const infratores = arquivos(raiz)
      .filter((p) => !p.includes(`${path.sep}test${path.sep}`) && !p.endsWith(".test.tsx") && !p.endsWith(".test.ts"))
      // Marca oficial do Google e o circulo giratorio da roleta nao sao series.
      .filter((p) => !p.endsWith("GoogleOAuthButton.tsx") && !p.endsWith("LuckyWheel.tsx"))
      .filter((p) => /(stroke|fill)="#[0-9a-fA-F]{3,8}"/.test(readFileSync(p, "utf8")))
      .map((p) => path.relative(raiz, p));
    expect(infratores).toEqual([]);
  });

  it.each([
    ["claro", ":root", "card"],
    ["escuro", ".dark", "card"],
  ])("cada serie passa de 3:1 contra o card no tema %s", (_tema, seletor, fundo) => {
    const t = bloco(seletor);
    for (let i = 1; i <= 8; i++) {
      const razao = contraste(t[`chart-${i}`], t[fundo]);
      expect(razao, `chart-${i} sobre ${fundo}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("series vizinhas se distinguem por traco e marcador alem da cor", () => {
    const estilos = [0, 1, 2].map(estiloDaSerie);
    expect(new Set(estilos.map((e) => e.tracejado)).size).toBe(3);
    expect(new Set(estilos.map((e) => e.marca)).size).toBe(3);
    expect(estilos[1].cor).not.toBe(estilos[2].cor);
  });

  it("evita o par ambar/verde indistinguivel em deuteranopia", () => {
    const base = bloco(":root");
    const tons = Array.from({ length: 8 }, (_, i) => matiz(base[`chart-${i + 1}`]));
    expect(tons).toHaveLength(8);
    expect(tons.every((t) => Number.isFinite(t)), `tons: ${tons.join(",")}`).toBe(true);
    // Nenhum par verde (~100-160) e ambar/laranja (~20-50) vizinho na ordem da paleta.
    for (let i = 0; i < tons.length - 1; i++) {
      const vizinhoAmbarVerde =
        (tons[i] >= 80 && tons[i] <= 180 && tons[i + 1] >= 15 && tons[i + 1] <= 55) ||
        (tons[i + 1] >= 80 && tons[i + 1] <= 180 && tons[i] >= 15 && tons[i] <= 55);
      expect(vizinhoAmbarVerde, `chart-${i + 1} e chart-${i + 2}`).toBe(false);
    }
  });

  it("BIChartComponents usa a mesma paleta", () => {
    const bi = readFileSync(path.resolve(raiz, "components/bi/BIChartComponents.tsx"), "utf8");
    expect(bi).toContain('export { CHART_COLORS } from "@/hooks/useChartColors"');
  });
});
