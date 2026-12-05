import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const raiz = path.resolve(process.cwd());
const css = readFileSync(path.resolve(raiz, "src/index.css"), "utf8");
const tailwind = readFileSync(path.resolve(raiz, "tailwind.config.ts"), "utf8");

const ARQUIVOS_DE_JOGO = [
  "src/components/DailyQuests.tsx",
  "src/components/DepartmentMissions.tsx",
  "src/components/shop/RewardCard.tsx",
  "src/components/shop/PurchaseHistory.tsx",
  "src/pages/Shop.tsx",
  "src/components/ui/micro-quest-card.tsx",
  "src/components/ui/weekly-goals-tracker.tsx",
  "src/components/ui/daily-login-bonus.tsx",
  "src/components/WeeklyChallengeCard.tsx",
  "src/components/LeagueCard.tsx",
];

// Sobre gradiente de cor fixa o branco continua legivel e proposital; texto de
// verdade (titulo, descricao, valor) precisa ser token, senao some no tema claro.
const COR_FIXA_DE_TEMA_ESCURO = /\b(?:text|bg)-(?:zinc|neutral|slate)-(?:[3-9]\d{2})\b|\btext-white\b|\bbg-white\b/;

function tokens(seletor: string): Record<string, string> {
  const abre = css.indexOf(`\n  ${seletor} {`);
  const corpo = css.slice(abre, css.indexOf("}", abre));
  const achados: Record<string, string> = {};
  for (const m of corpo.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/g)) {
    achados[m[1]] = `${m[2]} ${m[3]}% ${m[4]}%`;
  }
  return achados;
}

describe("cores de jogo seguem o tema (etapa 108)", () => {
  it.each(ARQUIVOS_DE_JOGO)("sem cor fixa de tema escuro em %s", (arquivo) => {
    const linhas = readFileSync(path.resolve(raiz, arquivo), "utf8").split("\n");
    const ofensoras = linhas
      .map((linha, i) => ({ linha: i + 1, texto: linha }))
      .filter(({ texto }) => COR_FIXA_DE_TEMA_ESCURO.test(texto))
      // Texto sobre gradiente/pilula colorida fixa (purple, blue, success, cor da categoria) e sobre midia: legitimo.
      .filter(({ texto }) => !/bg-(?:purple|blue|primary|success|warning|destructive)|text-on-media|bg-on-media|text-white\/\d/.test(texto));

    expect(ofensoras.map(({ linha, texto }) => `${arquivo}:${linha} ${texto.trim()}`)).toEqual([]);
  });

  it("existe o token de texto sobre midia nos dois temas", () => {
    expect(tokens(":root")["on-media"]).toBeDefined();
    expect(tokens(".dark")["on-media"]).toBeDefined();
    expect(tailwind).toMatch(/"on-media":\s*"hsl\(var\(--on-media\)\)"/);
  });
});
