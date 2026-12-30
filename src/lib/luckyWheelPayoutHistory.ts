/**
 * Série histórica de payout da Roleta da sorte.
 *
 * Motor PURO (sem I/O): recebe as linhas de `lucky_wheel_payout_snapshots`
 * geradas pelo cron diário e devolve uma série densa (dias sem snapshot viram
 * lacunas explícitas), com o valor crítico de χ² por dia, o desvio de custo e
 * a tendência linear — tudo pronto para gráfico e para leitura de auditoria.
 *
 * Toda a matemática vive aqui para poder ser simulada em centenas de cenários
 * antes de tocar a UI.
 */
import { chiSquareCritical } from "./luckyWheelPayoutAlerts";

/** Linha crua vinda do banco (tolerante a nulos e tipos textuais do PostgREST). */
export interface PayoutSnapshotRow {
  snapshot_date: string;
  spins?: number | string | null;
  unique_users?: number | string | null;
  coins_paid?: number | string | null;
  xp_paid?: number | string | null;
  projected_coins?: number | string | null;
  projected_xp?: number | string | null;
  chi_square?: number | string | null;
  degrees_of_freedom?: number | string | null;
  duplicate_spins?: number | string | null;
  unconfigured_spins?: number | string | null;
}

export type PayoutTrendStatus = "gap" | "insufficient" | "ok" | "warn" | "critical";

export interface PayoutTrendPoint {
  /** YYYY-MM-DD, sempre presente mesmo em dias sem snapshot. */
  date: string;
  /** `false` quando o dia não possui snapshot (lacuna preenchida). */
  present: boolean;
  spins: number;
  uniqueUsers: number;
  coinsPaid: number;
  xpPaid: number;
  projectedCoins: number;
  projectedXp: number;
  chiSquare: number;
  degreesOfFreedom: number;
  duplicateSpins: number;
  unconfiguredSpins: number;
  /** Limite de atenção de χ² para os graus de liberdade do dia (0 se indefinido). */
  chiWarn: number;
  /** Limite crítico de χ². */
  chiCritical: number;
  /** (pago - projetado) / projetado, em moedas. 0 quando não há projeção. */
  coinsDeviation: number;
  /** Idem para XP. */
  xpDeviation: number;
  status: PayoutTrendStatus;
}

export interface PayoutTrendSummary {
  days: number;
  daysWithData: number;
  gaps: number;
  totalSpins: number;
  totalCoinsPaid: number;
  totalProjectedCoins: number;
  totalXpPaid: number;
  totalProjectedXp: number;
  /** Desvio agregado de moedas no período. */
  coinsDeviation: number;
  xpDeviation: number;
  warnDays: number;
  criticalDays: number;
  /** Custo médio em moedas por giro (0 sem giros). */
  avgCoinsPerSpin: number;
  /** Inclinação da regressão linear do custo diário em moedas (moedas/dia). */
  coinsTrendPerDay: number;
  /** Inclinação da regressão de χ² normalizado (χ²/df) por dia. */
  chiTrendPerDay: number;
  worstDay: PayoutTrendPoint | null;
}

export interface PayoutTrendResult {
  points: PayoutTrendPoint[];
  summary: PayoutTrendSummary;
}

export interface PayoutTrendOptions {
  /** Amostra mínima de giros no dia para julgar a distribuição. Padrão: 50. */
  minSpins?: number;
  /** p-valor de atenção. Padrão: 0,01. */
  warnP?: number;
  /** p-valor crítico. Padrão: 0,0001. */
  criticalP?: number;
  /** Último dia da janela (YYYY-MM-DD). Padrão: maior data presente. */
  endDate?: string;
  /** Tamanho da janela em dias. Padrão: cobre da menor à maior data. */
  days?: number;
}

const DAY_MS = 86_400_000;
const DEFAULTS = { minSpins: 50, warnP: 0.01, criticalP: 0.0001 } as const;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function nonNegative(value: unknown): number {
  const n = num(value);
  return n > 0 ? n : 0;
}

/** Aceita apenas datas ISO válidas de calendário (rejeita 2024-02-31). */
export function isValidDay(date: string): boolean {
  if (typeof date !== "string" || !DATE_RE.test(date)) return false;
  const ts = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(ts)) return false;
  return new Date(ts).toISOString().slice(0, 10) === date;
}

function shiftDay(date: string, delta: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + delta * DAY_MS).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

function deviation(actual: number, projected: number): number {
  if (projected <= 0) return 0;
  return (actual - projected) / projected;
}

/** Regressão linear simples: devolve a inclinação por passo de índice. */
function slope(values: Array<{ x: number; y: number }>): number {
  if (values.length < 2) return 0;
  const n = values.length;
  const meanX = values.reduce((acc, v) => acc + v.x, 0) / n;
  const meanY = values.reduce((acc, v) => acc + v.y, 0) / n;
  let cov = 0;
  let varX = 0;
  for (const v of values) {
    cov += (v.x - meanX) * (v.y - meanY);
    varX += (v.x - meanX) ** 2;
  }
  if (varX <= 0) return 0;
  const s = cov / varX;
  return Number.isFinite(s) ? s : 0;
}

function emptyPoint(date: string): PayoutTrendPoint {
  return {
    date,
    present: false,
    spins: 0,
    uniqueUsers: 0,
    coinsPaid: 0,
    xpPaid: 0,
    projectedCoins: 0,
    projectedXp: 0,
    chiSquare: 0,
    degreesOfFreedom: 0,
    duplicateSpins: 0,
    unconfiguredSpins: 0,
    chiWarn: 0,
    chiCritical: 0,
    coinsDeviation: 0,
    xpDeviation: 0,
    status: "gap",
  };
}

/**
 * Consolida linhas duplicadas do mesmo dia somando volumes e mantendo o pior
 * χ² observado — reexecuções do cron nunca inflam a série.
 */
function foldRows(rows: PayoutSnapshotRow[]): Map<string, PayoutTrendPoint> {
  const byDay = new Map<string, PayoutTrendPoint>();
  for (const row of rows) {
    const date = typeof row?.snapshot_date === "string" ? row.snapshot_date.slice(0, 10) : "";
    if (!isValidDay(date)) continue;

    const current = byDay.get(date) ?? { ...emptyPoint(date), present: true };
    const chi = nonNegative(row.chi_square);
    const df = Math.max(0, Math.floor(nonNegative(row.degrees_of_freedom)));

    byDay.set(date, {
      ...current,
      present: true,
      spins: current.spins + nonNegative(row.spins),
      uniqueUsers: Math.max(current.uniqueUsers, nonNegative(row.unique_users)),
      coinsPaid: current.coinsPaid + nonNegative(row.coins_paid),
      xpPaid: current.xpPaid + nonNegative(row.xp_paid),
      projectedCoins: current.projectedCoins + nonNegative(row.projected_coins),
      projectedXp: current.projectedXp + nonNegative(row.projected_xp),
      chiSquare: Math.max(current.chiSquare, chi),
      degreesOfFreedom: Math.max(current.degreesOfFreedom, df),
      duplicateSpins: current.duplicateSpins + nonNegative(row.duplicate_spins),
      unconfiguredSpins: current.unconfiguredSpins + nonNegative(row.unconfigured_spins),
    });
  }
  return byDay;
}
