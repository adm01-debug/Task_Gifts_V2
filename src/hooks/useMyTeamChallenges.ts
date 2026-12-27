import { useQuery } from "@tanstack/react-query";
import { buscarMeusDesafios } from "@/services/teamChallengesService";
import type { DesafioEmEquipe } from "@/services/teamChallengesService";

export const teamChallengeKeys = {
  all: ["team-challenges", "meus"] as const,
};

/** Desafios colaborativos ativos das equipes do usuário logado. */
export function useMyTeamChallenges() {
  return useQuery<DesafioEmEquipe[]>({
    queryKey: teamChallengeKeys.all,
    queryFn: buscarMeusDesafios,
    staleTime: 60_000,
    // Sem realtime: polling espaçado; voltar à aba já atualiza (etapa 122).
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
}
