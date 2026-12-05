import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Bloco de tokens de um seletor (:root ou .dark) do src/index.css. */
function bloco(seletor: string): Record<string, string> {
  const css = readFileSync(path.resolve(process.cwd(), "src/index.css"), "utf8");
  const abre = css.indexOf(`${seletor} {`);
  const corpo = css.slice(abre, css.indexOf("}", abre));
  const tokens: Record<string, string> = {};
  for (const m of corpo.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/g)) {
    tokens[m[1]] = `${m[2]} ${m[3]}% ${m[4]}%`;
  }
  return tokens;
}

function luminancia(hsl: string): number {
  const [h, s, l] = hsl.split(" ").map((n) => parseFloat(n));
  const c = (1 - Math.abs((2 * l) / 100 - 1)) * (s / 100);
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l / 100 - c / 2;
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

describe("etapa 101: texto de aviso e texto de apoio legíveis", () => {
  it("--warning-text passa 4,5:1 sobre card e sobre muted nos dois temas", () => {
    for (const seletor of [":root", ".dark"]) {
      const tema = bloco(seletor);
      expect(tema["warning-text"], `${seletor} sem --warning-text`).toBeDefined();
      expect(contraste(tema["warning-text"], tema.card)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(tema["warning-text"], tema.muted)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("tailwind expõe a cor warning.strong", () => {
    const config = readFileSync(path.resolve(process.cwd(), "tailwind.config.ts"), "utf8");
    expect(config).toContain('strong: "hsl(var(--warning-text))"');
  });

  it("nenhuma cor amarela/âmbar fixa é usada como texto nos componentes", () => {
    const raiz = path.resolve(process.cwd(), "src");
    const achados: string[] = [];
    const varrer = (dir: string) => {
      for (const entrada of readdirSync(dir, { withFileTypes: true })) {
        const completo = path.join(dir, entrada.name);
        if (entrada.isDirectory()) {
          varrer(completo);
          continue;
        }
        if (!/\.(ts|tsx)$/.test(entrada.name)) continue;
        const texto = readFileSync(completo, "utf8");
        if (/\btext-(yellow|amber)-(300|400|500)\b/.test(texto)) achados.push(completo);
      }
    };
    varrer(raiz);
    expect(achados).toEqual([]);
  });
});