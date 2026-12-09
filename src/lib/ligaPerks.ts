import type { League } from "@/services/leaguesService";

/**
 * Perks exibidos abaixo da tabela de divisões.
 *
 * Os três cartões originais eram texto fixo ("até 20% mais XP", "insígnias
 * holográficas", "descontos na Loja") sem nenhuma coluna por trás: os descontos
 * da Loja vêm de `promo_codes`, não da liga, e não existe insígnia de divisão no
 * banco. O que a liga realmente entrega está em `leagues`: `xp_bonus_percent`,
 * `promotion_slots` e o `min_xp_weekly` da divisão de cima.
 */
export interface PerkPaDivisao {
  titulo: string;
  valor: string;
  descricao: string;
}

/** Divisão imediatamente acima, mesmo que `ligas` venha em ordem arbitrária. */
export function proximaDivisao(ligaAtual: League | null | undefined, ligas: League[]): League | null {
  if (!ligaAtual) return null;
  return (
    [...ligas].filter((l) => l.tier > ligaAtual.tier).sort((a, b) => a.tier - b.tier)[0] ?? null
  );
}

/** Texto dos três cartões: sempre derivado da liga atual, nunca constante. */
export function perksDaDivisao(
  ligaAtual: League | null | undefined,
  ligas: League[],
): PerkPaDivisao[] {
  const proxima = proximaDivisao(ligaAtual, ligas);

  return [
    {
      titulo: "Bônus de XP",
      valor: ligaAtual ? `+${ligaAtual.xp_bonus_percent}%` : "—",
      descricao: ligaAtual
        ? `Aplicado pela divisão ${ligaAtual.name} em todas as atividades.`
        : "Entre em uma divisão para receber o bônus de XP.",
    },
    {
      titulo: "Vagas de promoção",
      valor: ligaAtual ? String(ligaAtual.promotion_slots) : "—",
      descricao: ligaAtual
        ? `Os ${ligaAtual.promotion_slots} primeiros do placar sobem de divisão.`
        : "Sem divisão, não há placar para promoção.",
    },
    {
      titulo: "Próxima divisão",
      valor: proxima ? proxima.name : ligaAtual ? "Divisão máxima" : "—",
      descricao: proxima
        ? `Precisa de ${proxima.min_xp_weekly} XP na semana para competir nela.`
        : ligaAtual
          ? "Você já está na divisão mais alta da escada."
          : "Sem divisão, não há próxima etapa.",
    },
  ];
}
