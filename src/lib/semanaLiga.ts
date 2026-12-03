import { diaLocal, inicioDoDia } from "@/lib/diaLocal";

/**
 * Fim do ciclo semanal da liga em America/Sao_Paulo.
 *
 * `user_leagues.week_start` é a segunda-feira 00:00 do ciclo
 * (`DATE_TRUNC('week', ...)` no banco). O ciclo seguinte começa 7 dias depois.
 * Retorna `null` quando a data vier nula ou inválida, para a tela esconder o
 * texto em vez de mostrar prazo inventado.
 */
export function fimDaSemanaDaLiga(weekStart: string | null | undefined): Date | null {
  if (!weekStart) return null;
  const inicio = new Date(inicioDoDia(weekStart.slice(0, 10)));
  if (Number.isNaN(inicio.getTime())) return null;
  return new Date(inicio.getTime() + 7 * 24 * 60 * 60 * 1000);
}

/** Quanto falta para o fim do ciclo, já formatado (`2D 14H` / `14H 05M` / `37M`). */
export function tempoAteFimDaSemana(weekStart: string | null | undefined, agora: Date = new Date()): string | null {
  const fim = fimDaSemanaDaLiga(weekStart);
  if (!fim) return null;

  const minutos = Math.max(0, Math.round((fim.getTime() - agora.getTime()) / 60000));
  const dias = Math.floor(minutos / 1440);
  const horas = Math.floor((minutos % 1440) / 60);
  const mins = minutos % 60;

  if (dias > 0) return `${dias}D ${horas}H`;
  if (horas > 0) return `${horas}H ${String(mins).padStart(2, "0")}M`;
  return `${mins}M`;
}

/** A semana local de um instante (para comparar com `week_start`). */
export function semanaLocal(quando: Date = new Date()): string {
  const dia = new Date(inicioDoDia(diaLocal(quando)));
  const diaDaSemana = dia.getUTCDay();
  const desdeSegunda = (diaDaSemana + 6) % 7;
  dia.setUTCDate(dia.getUTCDate() - desdeSegunda);
  return dia.toISOString().slice(0, 10);
}
