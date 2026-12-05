import { differenceInCalendarDays, startOfDay } from "date-fns";

/**
 * Etapa 175: a lista de notificacoes deixa de ser plana. Cada item tem um
 * balde por idade ("Hoje", "Ontem", "Esta semana", "Mais antigas") e os itens
 * seguidos do mesmo tipo com o mesmo titulo viram um so' ("Ana e +3
 * curtiram"), preservando todos os ids para marcar como lido ou abrir.
 */

export type BaldeDeNotificacoes = "hoje" | "ontem" | "semana" | "antigas";

export const ROTULO_DO_BALDE: Record<BaldeDeNotificacoes, string> = {
  hoje: "Hoje",
  ontem: "Ontem",
  semana: "Esta semana",
  antigas: "Mais antigas",
};

export const ORDEM_DOS_BALDES: BaldeDeNotificacoes[] = ["hoje", "ontem", "semana", "antigas"];

export function baldeDe(dataIso: string, agora: Date = new Date()): BaldeDeNotificacoes {
  const dias = differenceInCalendarDays(startOfDay(agora), startOfDay(new Date(dataIso)));
  if (dias <= 0) return "hoje";
  if (dias === 1) return "ontem";
  if (dias < 7) return "semana";
  return "antigas";
}

export interface ItemDeNotificacao<T> {
  /** Item representante (o mais recente do grupo). */
  principal: T;
  /** Todos os itens colapsados, do mais recente para o mais antigo. */
  itens: T[];
  /** Quantos itens a mais alem do principal ("Ana e +3"). */
  excedentes: number;
}

interface Colapsavel {
  type: string;
  title: string;
}

/**
 * Junta itens seguidos do mesmo tipo e mesmo titulo. So junta o que esta
 * adjacente na lista, para nao misturar avisos que a pessoa leu em ordens
 * diferentes.
 */
export function colapsarSeguidos<T extends Colapsavel>(itens: T[]): ItemDeNotificacao<T>[] {
  const saida: ItemDeNotificacao<T>[] = [];
  for (const item of itens) {
    const ultimo = saida[saida.length - 1];
    if (ultimo && ultimo.principal.type === item.type && ultimo.principal.title === item.title) {
      ultimo.itens.push(item);
      ultimo.excedentes += 1;
      continue;
    }
    saida.push({ principal: item, itens: [item], excedentes: 0 });
  }
  return saida;
}

export interface GrupoDeNotificacoes<T> {
  balde: BaldeDeNotificacoes;
  rotulo: string;
  itens: ItemDeNotificacao<T>[];
}

/** Agrupa preservando a ordem de chegada (a lista ja' vem do mais novo). */
export function agruparNotificacoes<T extends Colapsavel & { created_at: string }>(
  notificacoes: T[],
  agora: Date = new Date(),
): GrupoDeNotificacoes<T>[] {
  const porBalde = new Map<BaldeDeNotificacoes, T[]>();
  for (const n of notificacoes) {
    const b = baldeDe(n.created_at, agora);
    const lista = porBalde.get(b);
    if (lista) lista.push(n);
    else porBalde.set(b, [n]);
  }
  return ORDEM_DOS_BALDES.filter((b) => porBalde.has(b)).map((b) => ({
    balde: b,
    rotulo: ROTULO_DO_BALDE[b],
    itens: colapsarSeguidos(porBalde.get(b)!),
  }));
}
