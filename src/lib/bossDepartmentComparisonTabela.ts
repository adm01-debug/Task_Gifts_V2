/**
 * Tabela do comparativo entre departamentos (Chefão) — a mesma que a tela
 * mostra, entregue como linhas e colunas em vez de arquivo (E183: nenhuma tela
 * exporta relatório).
 *
 * Premissas explícitas:
 * - reaproveita `compareDepartments` como fonte única da verdade, garantindo
 *   que a tabela reflita exatamente o que a UI mostra (mesma janela, mesmo
 *   ranking, mesma suavização bayesiana);
 * - percentuais são arredondados em 2 casas e o abate médio vai em minutos;
 * - determinístico e livre de I/O.
 */

import {
  compareDepartments,
  NO_DEPARTMENT,
  type ComparisonOptions,
} from "./bossDepartmentComparison";
import type { BossHistoryInput } from "./bossHistory";

export const BOSS_COMPARISON_TABLE_HEADERS = [
  "rank",
  "departamento_id",
  "departamento",
  "batalhas",
  "vitorias",
  "derrotas",
  "taxa_vitoria_pct",
  "taxa_ajustada_pct",
  "hp_destruido",
  "moedas",
  "xp",
  "abate_medio_min",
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

function pct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 10000) / 100;
}

export interface BossComparisonTableOptions extends ComparisonOptions {
  /** Mapa id -> nome para rótulos legíveis. Ausências caem em "Departamento". */
  departmentNames?: ReadonlyMap<string, string> | Record<string, string> | null;
}

function resolveName(
  id: string,
  names: BossComparisonTableOptions["departmentNames"],
): string {
  if (id === NO_DEPARTMENT) return "Sem departamento";
  if (!names) return "Departamento";
  const found =
    names instanceof Map ? names.get(id) : (names as Record<string, string>)[id];
  return found && String(found).trim() ? String(found) : "Departamento";
}

/** Linhas do comparativo entre departamentos, na ordem da tela. */
export function buildBossComparisonTable(
  battles: readonly BossHistoryInput[],
  options: BossComparisonTableOptions = {},
): string[][] {
  const { departmentNames, ...comparison } = options;
  const result = compareDepartments(battles, comparison);

  return result.rows.map((row) => [
    celula(row.rank),
    celula(row.departmentId),
    celula(resolveName(row.departmentId, departmentNames)),
    celula(row.battles),
    celula(row.victories),
    celula(row.defeats),
    celula(pct(row.winRate)),
    celula(pct(row.adjustedWinRate)),
    celula(row.hpDestroyed),
    celula(row.coinsAwarded),
    celula(row.xpAwarded),
    celula(row.avgKillMs === null ? "" : Math.round(row.avgKillMs / 60000)),
  ]);
}
