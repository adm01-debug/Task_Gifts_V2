/**
 * Curva de nível única do front.
 *
 * A fonte da verdade é o servidor: `economy_credit` grava
 * `level = GREATEST(level, floor((xp + ganho) / 1000) + 1)` e nunca rebaixa o
 * nível. O front só precisa saber em que ponto do nível atual o usuário está.
 */
export const XP_PER_LEVEL = 1000;

export interface LevelProgress {
  /** XP conquistado dentro do nível atual (0..XP_PER_LEVEL). */
  inLevel: number;
  /** XP necessário para fechar o nível inteiro. */
  needed: number;
  /** Percentual do nível atual (0..100). */
  percent: number;
}

export function levelProgress(xp: number, level: number): LevelProgress {
  const safeXp = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  const safeLevel = Number.isFinite(level) && level >= 1 ? Math.floor(level) : 1;
  const floorXp = (safeLevel - 1) * XP_PER_LEVEL;
  const inLevel = Math.min(XP_PER_LEVEL, Math.max(0, Math.floor(safeXp - floorXp)));
  return {
    inLevel,
    needed: XP_PER_LEVEL,
    percent: (inLevel / XP_PER_LEVEL) * 100,
  };
}
