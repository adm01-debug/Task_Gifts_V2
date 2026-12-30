/**
 * Motor puro de reconciliação de payout da Roleta da sorte.
 *
 * Responde à pergunta de governança econômica: **o que a roleta realmente
 * pagou bate com o que a calibração projetou?**
 *
 * Nenhuma função aqui toca no banco nem decide prêmio — recebe os giros já
 * lidos (`lucky_wheel_spins`) e a projeção de `projectWheel`, e devolve
 * estatísticas + anomalias. Isso permite simular centenas de cenários em
 * teste, incluindo fraude, adulteração de valores e desvio estatístico.
 */

import { projectWheel, type OddsPrize, type WheelProjection } from "./luckyWheelOdds";

export interface PayoutSpin {
  id: string;
  user_id: string;
  prize_id: string | null;
  prize_label: string;
  prize_type: string;
  amount: number;
  spin_date: string;
  created_at: string;
}

export interface PayoutTotals {
  spins: number;
  uniqueUsers: number;
  coinsPaid: number;
  xpPaid: number;
  achievements: number;
  emptySpins: number;
  /** Moedas por giro efetivamente pagas. */
  coinsPerSpin: number;
  xpPerSpin: number;
  spinsPerUser: number;
}

export type ReconciliationStatus = "ok" | "insufficient" | "watch" | "anomaly" | "unconfigured";

export interface PrizeReconciliation {
  prizeId: string | null;
  label: string;
  observed: number;
  observedShare: number;
  expectedShare: number;
  expectedCount: number;
  /** observado − esperado (em giros). */
  delta: number;
  /** Desvio padronizado binomial; 0 quando a amostra é insuficiente. */
  zScore: number;
  status: ReconciliationStatus;
  coinsPaid: number;
  xpPaid: number;
  /** Giros cujo valor pago divergiu do valor configurado do prêmio. */
  amountMismatches: number;
}

export interface DailyPayout {
  date: string;
  spins: number;
  coins: number;
  xp: number;
}

export type PayoutAlertLevel = "error" | "warning" | "info";

export interface PayoutAlert {
  level: PayoutAlertLevel;
  code: string;
  message: string;
  prizeId?: string | null;
}

export interface PayoutReport {
  totals: PayoutTotals;
  prizes: PrizeReconciliation[];
  daily: DailyPayout[];
  alerts: PayoutAlert[];
  /** Custo projetado pela calibração para a mesma quantidade de giros. */
  projectedCoins: number;
  projectedXp: number;
  /** realizado − projetado. */
  coinsDelta: number;
  xpDelta: number;
  /** realizado / projetado (0 quando não há projeção). */
  coinsRatio: number;
  /** Soma dos qui-quadrados dos setores com amostra suficiente. */
  chiSquare: number;
  /** Giros com chave de prêmio fora da configuração atual. */
  unconfiguredSpins: number;
  /** Violações de "um giro por usuário por dia" detectadas nos dados. */
  duplicateSpins: number;
}

export interface PayoutOptions {
  /** |z| a partir do qual o setor entra em observação. */
  watchZ?: number;
  /** |z| a partir do qual o setor é tratado como anomalia. */
  anomalyZ?: number;
  /** Contagem esperada mínima para o teste binomial ser confiável. */
  minExpected?: number;
  /** Desvio relativo de custo tolerado antes de alertar (0..1). */
  costTolerance?: number;
}

const DEFAULTS: Required<PayoutOptions> = {
  watchZ: 2,
  anomalyZ: 3.5,
  minExpected: 8,
  costTolerance: 0.25,
};

function safeInt(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

function nonNegative(value: unknown): number {
  return Math.max(0, safeInt(value));
}

function safeDivide(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return 0;
  return numerator / denominator;
}

/** Dia local do giro: usa `spin_date` (já em America/Sao_Paulo) e cai para `created_at`. */
function spinDay(spin: PayoutSpin): string {
  const raw = typeof spin.spin_date === "string" ? spin.spin_date.slice(0, 10) : "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const created = typeof spin.created_at === "string" ? spin.created_at.slice(0, 10) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(created) ? created : "desconhecido";
}

