import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { getRankTier, type RankTier } from "@/components/RankingBadge";
import { profilesService } from "@/services/profilesService";

export interface UserRankData {
  rank: number | null;
  tier: RankTier;
  totalUsers: number;
  percentile: number | null;
  xp: number;
}

export function useUserRank() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["user-rank", user?.id],
    queryFn: async (): Promise<UserRankData> => {
      if (!user?.id) {
        return {
          rank: null,
          tier: null,
          totalUsers: 0,
          percentile: null,
          xp: 0,
        };
      }

      // Rank = 1 + quantos perfis tem mais XP que o meu. O calculo (3
      // contagens agregadas) vive no profilesService desde o A75.
      const { xp: meuXp, rank, totalUsers, percentile } = await profilesService.getRank(user.id);

      return {
        rank,
        tier: getRankTier(rank),
        totalUsers,
        percentile,
        xp: meuXp,
      };
    },
    enabled: !!user?.id,
    staleTime: 60000, // 1 minute
    // São 3 contagens: polling espaçado; voltar à aba já atualiza (etapa 122).
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
}
