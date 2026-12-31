/**
 * Relatório consolidado do Chefão (Hall da fama + comparativo + metas).
 *
 * Premissas explícitas:
 * - existe UM único conjunto de filtros (departamento, janela em dias, meta) e
 *   todas as seções o respeitam, para que PDF, CSV e tela nunca divirjam;
 * - a janela é aplicada ANTES dos motores, filtrando pela data de conclusão
 *   real da batalha (`toHistoryRow`), e batalhas concluídas sem data confiável
 *   são contabilizadas em `excludedUndated` em vez de silenciosamente sumirem;
 * - o comparativo e as metas continuam usando `compareDepartments` /
 *   `evaluateWinRateGoals` como fonte única da verdade — aqui não há regra
 *   estatística nova, apenas composição;
 * - CSV segue RFC 4180 (tudo entre aspas, aspas internas duplicadas) e bloqueia
 *   CSV injection prefixando `'` em células iniciadas por `= + - @ TAB CR`;
 * - determinístico e livre de I/O (simulável em massa).
 */

import {
  summarizeBossHistory,
  toHistoryRow,
  formatDuration,
  type BossHistoryInput,
  type BossHistorySummary,
} from "./bossHistory";
import {
  buildBossHistoryTrend,
  type BossTrendResult,
} from "./bossHistoryTrend";
import {
  compareDepartments,
  NO_DEPARTMENT,
  type DepartmentComparisonResult,
} from "./bossDepartmentComparison";
import {
  evaluateWinRateGoals,
  type WinRateGoalsResult,
  type GoalStatus,
  type DropSeverity,
} from "./bossWinRateGoals";

const DAY_MS = 86_400_000;

export type DepartmentNames =
  | ReadonlyMap<string, string>
  | Record<string, string>
  | null
  | undefined;

export interface BossReportFilters {
  /** `null`/ausente = todos os departamentos. */
  departmentId?: string | null;
  /** Janela em dias; `0` = todo o histórico. Padrão: 90. */
  days?: number;
  /** Meta de aproveitamento 0..1. Padrão: 0.6. */
  target?: number;
  /** Tolerância (pp) antes de considerar abaixo da meta. Padrão: 5. */
  tolerancePp?: number;
  /** Injetável para testes determinísticos. */
  now?: Date;
}

export interface BossReportMeta {
  departmentId: string | null;
  departmentLabel: string;
  days: number;
  target: number;
  tolerancePp: number;
  from: string | null;
  to: string;
  generatedAt: string;
  /** Batalhas concluídas descartadas por não terem data confiável. */
  excludedUndated: number;
  /** Batalhas concluídas dentro do recorte. */
  consideredBattles: number;
}

export interface BossReport {
  meta: BossReportMeta;
  history: BossHistorySummary;
  trend: BossTrendResult;
  comparison: DepartmentComparisonResult;
  goals: WinRateGoalsResult;
}

export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  no_data: "Sem dados",
  on_track: "Na meta",
  at_risk: "Em risco",
  below_target: "Abaixo da meta",
};

export const SEVERITY_LABEL: Record<DropSeverity, string> = {
  none: "Estável",
  watch: "Atenção",
  warning: "Alerta",
  critical: "Crítico",
};

export function resolveDepartmentName(id: string, names: DepartmentNames): string {
  if (id === NO_DEPARTMENT) return "Sem departamento";
  if (!names) return "Departamento";
  const found =
    names instanceof Map ? names.get(id) : (names as Record<string, string>)[id];
  return found && String(found).trim() ? String(found) : "Departamento";
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/** Percentual 0..1 -> número com 2 casas (ex.: 0.5123 => 51.23). */
export function pct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 10000) / 100;
}

/** Monta o relatório consolidado com filtros compartilhados por todas as seções. */
export function buildBossReport(
  battles: readonly BossHistoryInput[],
  filters: BossReportFilters = {},
  names?: DepartmentNames,
): BossReport {
  const departmentId = filters.departmentId ?? null;
  const days = Math.max(0, Math.trunc(filters.days ?? 90) || 0);
  const target = clamp01(Number(filters.target ?? 0.6));
  const tolerancePp = Math.max(0, Number(filters.tolerancePp ?? 5) || 0);
  const now = filters.now && Number.isFinite(filters.now.getTime())
    ? filters.now
    : new Date();
  const toMs = now.getTime();
  const fromMs = days > 0 ? toMs - days * DAY_MS : null;

  let excludedUndated = 0;
  const scoped: BossHistoryInput[] = [];
  for (const battle of battles ?? []) {
    if (departmentId && battle.department_id !== departmentId) continue;
    const row = toHistoryRow(battle);
    if (!row) continue; // rascunho/em andamento não entra no relatório
    const concludedMs = row.concludedAt ? Date.parse(row.concludedAt) : NaN;
    if (!Number.isFinite(concludedMs)) {
      excludedUndated += 1;
      if (fromMs === null) scoped.push(battle);
      continue;
    }
    if (fromMs !== null && (concludedMs < fromMs || concludedMs > toMs)) continue;
    scoped.push(battle);
  }

  const history = summarizeBossHistory(scoped, { departmentId: null, limit: 0 });
  // A janela já recortou o período; mantemos todos os meses resultantes.
  const trend = buildBossHistoryTrend(scoped, { months: 0 });
  const comparison = compareDepartments(scoped, {
    from: fromMs === null ? null : new Date(fromMs).toISOString(),
    to: new Date(toMs).toISOString(),
  });
  // Metas precisam da janela anterior: usam a base completa (já filtrada por
  // departamento) para não perder o bloco de comparação histórica.
  const goalsBase = departmentId
    ? (battles ?? []).filter((b) => b.department_id === departmentId)
    : (battles ?? []);
  const goals = evaluateWinRateGoals(goalsBase, {
    target,
    days: days > 0 ? days : 3650,
    tolerancePp,
    now,
  });

  return {
    meta: {
      departmentId,
      departmentLabel: departmentId
        ? resolveDepartmentName(departmentId, names)
        : "Toda a empresa",
      days,
      target,
      tolerancePp,
      from: fromMs === null ? null : new Date(fromMs).toISOString(),
      to: new Date(toMs).toISOString(),
      generatedAt: new Date(toMs).toISOString(),
      excludedUndated,
      consideredBattles: history.concluded,
    },
    history,
    trend,
    comparison,
    goals,
  };
}
