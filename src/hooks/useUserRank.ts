import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { supabase } from "@/integrations/supabase/client";
import { getRankTier, type RankTier } from "@/components/RankingBadge";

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

      // Rank = 1 + quantos perfis tem mais XP que o meu. Antes a consulta
      // baixava a tabela profiles inteira (id + xp de todos) a cada refetch de
      // 2 min no dashboard; agora são 3 contagens agregadas no servidor.
      const { data: meuPerfil, error: erroPerfil } = await supabase
        .from("profiles")
        .select("xp")
        .eq("id", user.id)
        .single();

      if (erroPerfil) throw erroPerfil;

      const meuXp = meuPerfil?.xp ?? 0;

      const [acima, total] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }).gt("xp", meuXp),
        supabase.from("profiles").select("id", { count: "exact", head: true }),
      ]);

      if (acima.error) throw acima.error;
      if (total.error) throw total.error;

      const totalUsers = total.count ?? 0;
      // Empate divide a posicao: quem chegou ao mesmo XP fica com o rank
      // atribuido ao proprio XP, sem depender da ordem de retorno das linhas.
      const rank = totalUsers > 0 ? (acima.count ?? 0) + 1 : null;

      const percentile =
        rank !== null && totalUsers > 0
          ? Math.round(((totalUsers - rank) / totalUsers) * 100)
          : null;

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
    refetchInterval: 120000, // Refetch every 2 minutes
  });
}
