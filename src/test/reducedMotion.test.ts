import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * O CSS do repo já trata prefers-reduced-motion (src/index.css:1120), mas o
 * framer-motion anima por JS: escreve transform/opacity no style do elemento,
 * onde a media query não alcança. Sem MotionConfig reducedMotion="user" as
 * ~245 telas com motion continuam animando para quem pediu menos movimento.
 */
const raiz = resolve(__dirname, "../..");

describe("preferência de menos movimento", () => {
  it("o app inteiro está sob MotionConfig que respeita sistema e toggle do app", () => {
    const providers = readFileSync(resolve(raiz, "src/components/Providers.tsx"), "utf8");
    // O MotionConfig vive no MotionProvider (etapa 54), que é montado no Providers.
    expect(providers).toMatch(/<MotionProvider>/);
    const motion = readFileSync(
      resolve(raiz, "src/components/accessibility/MotionProvider.tsx"),
      "utf8",
    );
    expect(motion).toMatch(/import \{ MotionConfig \} from "framer-motion"/);
    expect(motion).toMatch(/<MotionConfig reducedMotion=\{/);
    expect(motion).toContain('"always" : "user"');
    // Tem de envolver os children, não só um ramo solto.
    const inicio = motion.indexOf("<MotionConfig");
    const fim = motion.indexOf("</MotionConfig>");
    expect(fim).toBeGreaterThan(inicio);
    expect(motion.slice(inicio, fim)).toContain("{children}");
  });

  it("o CSS continua cobrindo animação declarativa", () => {
    expect(readFileSync(resolve(raiz, "src/index.css"), "utf8")).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  it("a barra inferior mobile é montada num lugar só", () => {
    const index = readFileSync(resolve(raiz, "src/pages/Index.tsx"), "utf8");
    const layout = readFileSync(resolve(raiz, "src/components/mobile/MobilePageLayout.tsx"), "utf8");
    expect(index).not.toMatch(/<MobileBottomNav/);
    expect(layout).not.toMatch(/<MobileBottomNav/);
    expect(readFileSync(resolve(raiz, "src/App.tsx"), "utf8")).toMatch(/<MobileBottomNav \/>/);
  });
});
