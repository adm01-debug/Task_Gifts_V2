import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapas 52/53: com AnimatePresence mode="wait" a rota nova só montava depois
 * da animação de saída (250 ms) e então animava a entrada — cada clique custava
 * ~500 ms. Agora a rota aparece na hora e só a entrada é animada, em <=150 ms.
 */
const raiz = resolve(__dirname, "../..");

const ler = (caminho: string) => readFileSync(resolve(raiz, caminho), "utf8");

describe("transição de rota sem espera de saída (etapas 52/53)", () => {
  it("o App não usa AnimatePresence mode=\"wait\" em volta das rotas", () => {
    const app = ler("src/App.tsx");
    expect(app).not.toMatch(/<AnimatePresence[^>]*mode="wait"/);
    // Etapa 186 envolveu as Routes no wrapper do Sentry; o que importa e que a
    // marca de remontagem por pathname continue na rota.
    expect(app).toMatch(/location=\{location\} key=\{location\.pathname\}/);
    expect(app).toContain("wrapReactRouterRouting(Routes)");
  });

  it("a transição anima só a entrada e não passa de 150 ms", () => {
    const transicao = ler("src/components/navigation/PageTransition.tsx");
    expect(transicao).not.toMatch(/\bexit=/);
    const duracoes = [...transicao.matchAll(/duration:\s*voltando\s*\?\s*([\d.]+)\s*:\s*([\d.]+)/g)];
    expect(duracoes).toHaveLength(1);
    const [, voltando, avancando] = duracoes[0];
    expect(Number(voltando)).toBeLessThanOrEqual(0.15);
    expect(Number(avancando)).toBeLessThanOrEqual(0.15);
    // Animar `filter` força repaint da página inteira a cada quadro.
    expect(transicao).not.toMatch(/filter:\s*"blur/);
  });

  it("a entrada do app fica em <=150 ms", () => {
    const app = ler("src/App.tsx");
    const entrada = app.match(/transition=\{\{ duration: ([\d.]+), ease: "easeOut" \}\}/);
    expect(entrada).not.toBeNull();
    expect(Number(entrada![1])).toBeLessThanOrEqual(0.15);
  });
});
