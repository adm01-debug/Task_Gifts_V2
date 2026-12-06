import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { activityReactionsService, ReactionCount } from "@/services/activityReactionsService";
import { useAuth } from "@/hooks/useAuth";
import { showErrorToast } from "@/lib/errorMessages";

export const activityReactionsKeys = {
  all: ["activity-reactions"] as const,
  byActivities: (activityIds: string[]) => [...activityReactionsKeys.all, ...activityIds] as const,
};

export function useActivityReactions(activityIds: string[]) {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const query = useQuery({
    queryKey: activityReactionsKeys.byActivities(activityIds),
    queryFn: () => activityReactionsService.getReactionsByActivityIds(activityIds, user?.id),
    enabled: activityIds.length > 0,
    staleTime: 30000,
  });

  // Real-time subscription
  useEffect(() => {
    if (activityIds.length === 0) return;

    const channel = supabase
      .channel("activity-reactions-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "activity_reactions",
        },
        () => {
          queryClient.invalidateQueries({ queryKey: activityReactionsKeys.all });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activityIds, queryClient]);

  return {
    reactions: query.data ?? {},
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useToggleReaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ activityId, userId, emoji }: { activityId: string; userId: string; emoji: string }) =>
      activityReactionsService.toggleReaction(activityId, userId, emoji),
    onMutate: async ({ activityId, emoji }) => {
      // Atualizacao otimista: o coracao responde ao toque e volta sozinho se o
      // servidor recusar. Sem isso a reacao so aparecia depois do round-trip.
      await queryClient.cancelQueries({ queryKey: activityReactionsKeys.all });
      const anterior = queryClient.getQueriesData<Record<string, ReactionCount[]>>({
        queryKey: activityReactionsKeys.all,
      });

      queryClient.setQueriesData<Record<string, ReactionCount[]>>(
        { queryKey: activityReactionsKeys.all },
        (atual) => {
          const lista = atual?.[activityId];
          if (!lista) return atual;
          return {
            ...atual,
            [activityId]: lista.map((r) =>
              r.emoji === emoji
                ? {
                    ...r,
                    userReacted: !r.userReacted,
                    count: Math.max(0, r.count + (r.userReacted ? -1 : 1)),
                  }
                : r
            ),
          };
        }
      );

      return { anterior };
    },
    onError: (erro, _vars, contexto) => {
      contexto?.anterior?.forEach(([chave, dados]) => queryClient.setQueryData(chave, dados));
      showErrorToast(erro, "processar reação");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: activityReactionsKeys.all });
    },
  });
}
