import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { socialFeedService } from "@/services/socialFeedService";

export const socialFeedKeys = {
  all: ["social-feed"] as const,
  recent: (limit: number) => [...socialFeedKeys.all, "recent", limit] as const,
  user: (userId: string, limit: number) => [...socialFeedKeys.all, "user", userId, limit] as const,
};

export function useSocialFeed(limit = 50) {
  const query = useQuery({
    queryKey: socialFeedKeys.recent(limit),
    queryFn: () => socialFeedService.getRecentActivities(limit),
    staleTime: 30000,
  });

  // Atualização do feed em segundo plano.
  // `audit_logs` NÃO está na publicação `supabase_realtime` (confirmado em
  // produção), então o canal `postgres_changes` antigo nunca disparava: o feed
  // do dashboard ficava parado. Aqui o refetch é periódico, curto o bastante
  // para o feed parecer vivo e longo o bastante para não pesar, e pausado
  // quando a aba está em segundo plano.
  const { refetch } = query;
  useEffect(() => {
    const INTERVALO_MS = 60_000;
    let timer: ReturnType<typeof setInterval> | null = null;

    const parar = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };

    const ligar = () => {
      parar();
      timer = setInterval(() => {
        if (document.visibilityState === "visible") void refetch();
      }, INTERVALO_MS);
    };

    const aoTrocarVisibilidade = () => {
      if (document.visibilityState === "visible") {
        void refetch();
        ligar();
      } else {
        parar();
      }
    };

    ligar();
    document.addEventListener("visibilitychange", aoTrocarVisibilidade);
    return () => {
      parar();
      document.removeEventListener("visibilitychange", aoTrocarVisibilidade);
    };
  }, [refetch]);

  return {
    activities: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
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
