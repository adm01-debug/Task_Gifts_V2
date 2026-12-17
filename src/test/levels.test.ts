import { describe, expect, it } from "vitest";
import { levelProgress, XP_PER_LEVEL } from "@/lib/levels";

/**
 * A curva do front tem de espelhar o servidor: economy_credit grava
 * level = GREATEST(level, floor(xp / 1000) + 1). Cada nível fecha em 1000 XP.
 */
describe("levelProgress", () => {
  it("começa zerado no nível 1", () => {
    expect(levelProgress(0, 1)).toEqual({ inLevel: 0, needed: XP_PER_LEVEL, percent: 0 });
  });

  it("conta XP dentro do nível atual", () => {
    expect(levelProgress(999, 1).inLevel).toBe(999);
    expect(levelProgress(2500, 3).inLevel).toBe(500);
  });

  it("vira o nível exatamente em 1000 XP", () => {
    expect(levelProgress(1000, 2).inLevel).toBe(0);
  });

  it("não acusa nível errado quando o servidor não rebaixa o nível", () => {
    const p = levelProgress(200, 5);
    expect(p.inLevel).toBe(0);
    expect(p.percent).toBe(0);
  });

  it("protege contra valores inválidos", () => {
    expect(levelProgress(-50, 0).inLevel).toBe(0);
    expect(levelProgress(Number.NaN, Number.NaN).needed).toBe(XP_PER_LEVEL);
  });
});
