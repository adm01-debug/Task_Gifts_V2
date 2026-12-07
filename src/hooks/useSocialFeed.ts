import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { socialFeedService } from "@/services/socialFeedService";

export const socialFeedKeys = {
  all: ["social-feed"] as const,
  recent: (limit: number) => [...socialFeedKeys.all, "recent", limit] as const,
  user: (userId: string, limit: number) => [...socialFeedKeys.all, "user", userId, limit] as const,
};

export function useSocialFeed(limit = 50) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: socialFeedKeys.recent(limit),
    queryFn: () => socialFeedService.getRecentActivities(limit),
    staleTime: 30000,
  });

  // Real-time subscription for new activities.
  // `audit_logs` recebe INSERT de toda a aplicação; invalidar a cada evento
  // refazia o feed inteiro de cada cliente conectado. As invalidações são
  // agrupadas em uma janela curta para que uma rajada de eventos custe uma
  // única refetched.
  useEffect(() => {
    let agendado: ReturnType<typeof setTimeout> | null = null;
    const channel = supabase
      .channel("social-feed-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "audit_logs",
        },
        () => {
          if (agendado) return;
          agendado = setTimeout(() => {
            agendado = null;
            queryClient.invalidateQueries({ queryKey: socialFeedKeys.all });
          }, 2000);
        }
      )
      .subscribe();

    return () => {
      if (agendado) clearTimeout(agendado);
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return {
    activities: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useUserFeed(userId: string | undefined, limit = 20) {
  return useQuery({
    queryKey: socialFeedKeys.user(userId ?? "", limit),
    queryFn: () => socialFeedService.getUserActivities(userId!, limit),
    enabled: !!userId,
    staleTime: 30000,
  });
}
