/**
 * Tabelas do relatório consolidado do Chefão — a tela mostra as seções em vez
 * de baixar arquivo (E183: nenhuma tela exporta relatório).
 *
 * Premissas explícitas:
 * - reaproveita `buildBossReport` como fonte única da verdade, então as linhas
 *   respeitam exatamente o mesmo departamento, janela e meta que os quadros
 *   de cima do cartão;
 * - percentuais saem em 2 casas com ponto decimal e o abate médio em minutos;
 * - determinístico e livre de I/O.
 */

import { resolveDepartmentName, type BossReport } from "./bossReport";

export const BOSS_REPORT_TABLE_HEADERS = {
  trend: [
    "mes",
    "batalhas",
    "vitorias",
    "derrotas",
    "taxa_vitoria_pct",
    "hp_destruido",
    "moedas",
    "xp",
  ],
  comparison: [
    "departamento",
    "batalhas",
    "vitorias",
    "derrotas",
    "taxa_vitoria_pct",
    "taxa_ajustada_pct",
    "abate_medio_min",
  ],
  goals: ["departamento", "batalhas", "taxa_vitoria_pct", "taxa_ajustada_pct", "situacao"],
  battles: [
    "titulo",
    "status",
    "resultado",
    "hp_destruido_pct",
    "duracao_abate_min",
    "moedas",
    "xp",
    "concluido_em",
  ],
} as const;

const RISKY_PREFIX = /^[=+\-@\t\r]/;

/** Texto pronto para a célula (sem fórmula executável por acidente). */
function celula(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "sim" : "nao";
  const texto = String(value);
  return RISKY_PREFIX.test(texto) ? `'${texto}` : texto;
}

function pct(value: number): number {
  return Number.isFinite(value) ? Math.round(value * 10000) / 100 : 0;
}

function minutos(ms: number | null): string {
  return ms === null || !Number.isFinite(ms) ? "" : String(Math.round(ms / 60000));
}

export interface BossReportTables {
  trend: string[][];
  comparison: string[][];
  goals: string[][];
  battles: string[][];
}

/** As quatro seções do relatório, em linhas e colunas. */
export function buildBossReportTables(
  report: BossReport,
  names?: Map<string, string> | Record<string, string>,
): BossReportTables {
  const departments = (id: string) => resolveDepartmentName(id, names ?? null);

  const trend = report.trend.points.map((p) => [
    celula(p.label),
    celula(p.battles),
    celula(p.victories),
    celula(p.defeats),
    celula(pct(p.winRate)),
    celula(p.hpDestroyed),
    celula(p.coinsAwarded),
    celula(p.xpAwarded),
  ]);

  const comparison = report.comparison.rows.map((r) => [
    celula(departments(r.departmentId)),
    celula(r.battles),
    celula(r.victories),
    celula(r.defeats),
    celula(pct(r.winRate)),
    celula(pct(r.adjustedWinRate)),
    celula(minutos(r.avgKillMs)),
  ]);

  const goals = report.goals.rows.map((r) => [
    celula(departments(r.departmentId)),
    celula(r.battles),
    celula(pct(r.winRate)),
    celula(pct(r.adjustedWinRate)),
    celula(r.status),
  ]);

  const battles = report.history.rows.map((r) => [
    celula(r.title),
    celula(r.status),
    celula(r.victory ? "vitoria" : "derrota"),
    celula(pct(r.hpDestroyedPct)),
    celula(minutos(r.killDurationMs)),
    celula(r.coinsPool),
    celula(r.xpPool),
    celula(r.concludedAt ?? ""),
  ]);

  return { trend, comparison, goals, battles };
}