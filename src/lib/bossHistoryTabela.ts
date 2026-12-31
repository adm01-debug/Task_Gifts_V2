/**
 * Tabela do Hall da fama do Chefão — a mesma que a tela mostra, entregue como
 * linhas e colunas em vez de arquivo (E183: nenhuma tela exporta relatório).
 *
 * Premissas explícitas:
 * - a tabela reflete EXATAMENTE as batalhas concluídas do escopo pedido
 *   (nunca rascunhos/andamento), reaproveitando o motor `summarizeBossHistory`
 *   como fonte única da verdade;
 * - títulos com vírgula, aspas ou quebra de linha aparecem como estão na
 *   célula, sem escapamento de arquivo;
 * - células iniciadas por `=`, `+`, `-` ou `@` recebem um apóstrofo antes, para
 *   que o texto copiado nunca vire fórmula;
 * - números usam ponto decimal;
 * - a função é determinística e livre de I/O (testável em massa).
 */

import { summarizeBossHistory, type BossHistoryInput } from "./bossHistory";

export const BOSS_HISTORY_TABLE_HEADERS = [
  "id",
  "titulo",
  "status",
  "resultado",
  "hp_total",
  "hp_destruido",
  "hp_destruido_pct",
  "duracao_abate_min",
  "moedas",
  "xp",
  "apurado",
  "concluido_em",
] as const;

const RISKY_PREFIX = /^[=+\-@\t\r]/;

/** Texto pronto para a célula da tela (sem aspas, sem fórmula executável). */
function celula(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "sim" : "nao";
  const texto = String(value);
  return RISKY_PREFIX.test(texto) ? `'${texto}` : texto;
}

export interface BossHistoryCsvOptions {
  departmentId?: string | null;
  /** 0 = todas as linhas (padrão da exportação, diferente do card). */
  limit?: number;
}

/** Linhas do histórico concluído, na ordem da tela. */
export function buildBossHistoryTable(
  battles: readonly BossHistoryInput[],
  options: BossHistoryCsvOptions = {},
): string[][] {
  const summary = summarizeBossHistory(battles, {
    departmentId: options.departmentId ?? null,
    limit: options.limit ?? 0,
  });

  return summary.rows.map((row) => [
    celula(row.id),
    celula(row.title),
    celula(row.status),
    celula(row.victory ? "vitoria" : "derrota"),
    celula(row.totalHp),
    celula(row.hpDestroyed),
    celula(Math.round(row.hpDestroyedPct * 10000) / 100),
    celula(row.killDurationMs === null ? "" : Math.round(row.killDurationMs / 60000)),
    celula(row.coinsPool),
    celula(row.xpPool),
    celula(row.settled),
    celula(row.concludedAt ?? ""),
  ]);
}
