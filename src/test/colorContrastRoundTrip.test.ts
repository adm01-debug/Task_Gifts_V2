import { describe, it, expect } from "vitest";
import { hexToHslString, meetsWCAG_AA, toHexColor } from "@/utils/colorContrast";

/**
 * Regressao: `OrganizationSettings` grava a cor como tripla HSL ("H S% L%", o
 * formato que `ThemeInjector` injeta em `--primary`/`--secondary`/`--accent"),
 * mas relia o valor cru do banco direto no `<input type="color">` e no preview
 * (`style={{ backgroundColor }}`), que so aceitam hex. Sem `toHexColor`, reabrir
 * a tela depois de salvar mostrava o seletor de cor preto e a previa sem cor.
 */
describe("toHexColor - normaliza cor do banco para o input type=color", () => {
  it("converte uma tripla HSL gravada pelo save de volta para hex (tolerando arredondamento de h/s/l)", () => {
    const hex = "#6366f1";
    const hsl = hexToHslString(hex);
    expect(hsl).not.toBeNull();
    const roundTripped = toHexColor(hsl, "#000000");
    expect(roundTripped).toMatch(/^#[0-9a-f]{6}$/i);
    // O arredondamento de h/s/l em hexToHslString perde precisao; o importante
    // e que o resultado seja um hex valido e proximo do original, nao mais
    // uma string HSL crua que quebraria o <input type="color">.
    const toRgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const [r1, g1, b1] = toRgb(hex);
    const [r2, g2, b2] = toRgb(roundTripped);
    expect(Math.abs(r1 - r2)).toBeLessThanOrEqual(3);
    expect(Math.abs(g1 - g2)).toBeLessThanOrEqual(3);
    expect(Math.abs(b1 - b2)).toBeLessThanOrEqual(3);
  });

  it("mantem um hex ja valido inalterado", () => {
    expect(toHexColor("#a855f7", "#000000")).toBe("#a855f7");
  });

  it("usa o fallback quando o valor e nulo ou irreconhecivel", () => {
    expect(toHexColor(null, "#10b981")).toBe("#10b981");
    expect(toHexColor("not-a-color", "#10b981")).toBe("#10b981");
  });
});

/**
 * Regressao: a regra "WCAG AA = 4.5:1" existia em dois lugares — o helper
 * `meetsWCAG_AA` (sem nenhum importador) e um `contrast >= 4.5` inline em
 * `OrganizationSettings`. Agora o componente usa o helper; estes casos prendem
 * o limiar para os dois nao divergirem de novo.
 */
describe("meetsWCAG_AA - limiar de 4.5:1 usado no save da organizacao", () => {
  it("aprova preto sobre branco (21:1) e reprova cinza claro sobre branco", () => {
    expect(meetsWCAG_AA("#000000", "#ffffff")).toBe(true);
    expect(meetsWCAG_AA("#cccccc", "#ffffff")).toBe(false);
  });

  it("aceita o formato HSL que o tema grava no banco", () => {
    expect(meetsWCAG_AA("0 0% 0%", "0 0% 100%")).toBe(true);
  });

  it("reprova cor irreconhecivel em vez de aprovar por acidente", () => {
    expect(meetsWCAG_AA("not-a-color", "#ffffff")).toBe(false);
  });
});
