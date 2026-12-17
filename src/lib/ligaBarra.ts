import type { League, LeagueHistory } from "@/services/leaguesService";

/**
 * Denominador da barra de desempenho de um ciclo já fechado no histórico.
 *
 * `min_xp_weekly` da própria liga é limiar de ENTRADA: quem está na liga já o
 * bateu, então a barra saturaria em 100% (e Bronze tem 0, o que dá NaN). A meta
 * honesta é o `min_xp_weekly` da liga de cima. Para o tier mais alto (sem liga
 * acima) usa o melhor `weekly_xp` do próprio histórico; sem nada, devolve 0 e a
 * tela mostra a barra vazia.
 */
export function metaDoCiclo(entry: LeagueHistory, leagues: League[], historico: LeagueHistory[]): number {
  const tierAtual = entry.to_league?.tier;
  const proxima =
    tierAtual === undefined ? undefined : leagues.find((l) => l.tier === tierAtual + 1);
  const doProximo = proxima?.min_xp_weekly ?? 0;
  if (doProximo > 0) return doProximo;

  return historico.reduce((maior, e) => Math.max(maior, e.weekly_xp), 0);
}

/** Percentual 0..100 do ciclo, sempre finito. */
export function percentoDoCiclo(xp: number, meta: number): number {
  if (!Number.isFinite(meta) || meta <= 0) return 0;
  const valor = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  return Math.min(100, (valor / meta) * 100);
}
