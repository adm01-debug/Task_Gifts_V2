import type { AttendanceRecord } from "@/services/attendanceService";

/**
 * Adaptadores dos widgets do dashboard.
 *
 * Os widgets (`ui/streak-tracker`, `ui/daily-login-bonus`) nasceram com arrays
 * de exemplo no proprio arquivo e eram montados sem props — o dashboard mostrava
 * sequencia e bonus que nao existiam. Aqui o dado real do banco (perfil, ponto)
 * e convertido para o formato de cada widget.
 */

export const XP_POR_BONUS_DIARIO = 20;
export const COINS_POR_BONUS_DIARIO = 5;
/** Semana completa: o setimo dia paga o dobro. */
export const BONUS_DO_SETIMO_DIA = 7;

/** Marcos de sequencia exibidos no widget. */
export const MARCOS_DE_STREAK = [3, 7, 14, 30, 60, 100];

interface RecompensaDoDia {
  dia: number;
  xp: number;
  coins: number;
  marco: boolean;
}

export function recompensaDoDia(dia: number): RecompensaDoDia {
  const fator = dia === BONUS_DO_SETIMO_DIA ? 2 : 1;
  return { dia, xp: XP_POR_BONUS_DIARIO * fator, coins: COINS_POR_BONUS_DIARIO * fator, marco: dia === BONUS_DO_SETIMO_DIA };
}

/** Segunda-feira da semana corrente, em horario local. */
export function segundaDaSemana(agora: Date = new Date()): Date {
  const d = new Date(agora);
  const desdeSegunda = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - desdeSegunda);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function proximoMarcoDoStreak(atual: number, marcos: number[]): number {
  return marcos.find((m) => m > atual) ?? marcos[marcos.length - 1] ?? 0;
}

export function chaveDoDiaLocal(data: Date | string): string {
  const d = typeof data === "string" ? new Date(data) : data;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Dias da semana (segunda a domingo) em que houve batida de ponto. */
export function atividadeDaSemana(registros: AttendanceRecord[], agora: Date = new Date()): boolean[] {
  const dias = new Set(registros.filter((r) => r?.check_in).map((r) => chaveDoDiaLocal(r.check_in)));
  const segunda = segundaDaSemana(agora);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(segunda);
    d.setDate(segunda.getDate() + i);
    return dias.has(chaveDoDiaLocal(d));
  });
}

export interface DiasDoBonusDiario {
  /** Slot do ciclo semanal em aberto hoje (1..7). */
  slotDeHoje: number;
  /** Slots ja pagos nesta semana. */
  slotsPagos: number[];
}

/**
 * Sequencia de dias com ponto batido, terminando hoje ou ontem. Hoje sem
 * batida nao quebra a sequencia: o dia ainda esta em aberto.
 */
export function diasDoBonusDiario({
  registros,
  agora = new Date(),
}: {
  registros: AttendanceRecord[];
  agora?: Date;
}): DiasDoBonusDiario {
  const diasComPonto = new Set(registros.filter((r) => r?.check_in).map((r) => chaveDoDiaLocal(r.check_in)));
  const batidoHoje = diasComPonto.has(chaveDoDiaLocal(agora));

  let seguidos = 0;
  for (let i = batidoHoje ? 0 : 1; i < BONUS_DO_SETIMO_DIA; i += 1) {
    const d = new Date(agora);
    d.setDate(agora.getDate() - i);
    if (!diasComPonto.has(chaveDoDiaLocal(d))) break;
    seguidos += 1;
  }

  const slotDeHoje = Math.min(BONUS_DO_SETIMO_DIA, seguidos + (batidoHoje ? 0 : 1));
  const slotsPagos = batidoHoje
    ? Array.from({ length: Math.min(seguidos, BONUS_DO_SETIMO_DIA) }, (_, i) => i + 1)
    : [];

  return { slotDeHoje, slotsPagos };
}
