import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const raiz = path.resolve(process.cwd());
const css = readFileSync(path.resolve(raiz, "src/styles/accessibility.css"), "utf8");
const painel = readFileSync(
  path.resolve(raiz, "src/components/accessibility/AccessibilitySettings.tsx"),
  "utf8"
);

/** Regras que começam com o seletor informado, até a chave de fechamento. */
function bloco(seletor: string): string {
  const inicio = css.indexOf(seletor);
  if (inicio === -1) return "";
  const fim = css.indexOf("}", inicio);
  return fim === -1 ? "" : css.slice(inicio, fim + 1);
}

describe("modo leitor de tela (screenReaderMode)", () => {
  it("a classe aplicada pelo provider tem regra CSS de verdade", () => {
    expect(css).toContain(".screen-reader-mode");
    const rotulos = bloco(".screen-reader-mode .sr-only");
    expect(rotulos, "sem regra para .sr-only, a classe nao expande rotulo nenhum").not.toBe("");
    expect(rotulos).toContain("position: static !important");
    expect(rotulos).toContain("clip: auto !important");
  });

  it("pausa animacoes decorativas para o texto nao mudar durante a leitura", () => {
    const animacoes = bloco(".screen-reader-mode *,");
    expect(animacoes, "sem regra de animacao, efeitos decorativos seguem rodando").not.toBe("");
    expect(animacoes).toContain("animation-duration: 0.01ms !important");
    expect(animacoes).toContain("transition-duration: 0.01ms !important");
  });

  it("o painel de acessibilidade expoe o controle, senao o estado fica sem entrada", () => {
    expect(painel).toContain('id: "screenReaderMode"');
    expect(painel).toContain("Modo leitor de tela");
  });
});
