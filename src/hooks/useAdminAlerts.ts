import { useQuery } from "@tanstack/react-query";
import { invokeEdgeSafe } from "@/lib/requestId";

export interface AdminAlert {
  type: string;
  severity: "low" | "medium" | "high" | "critical";
  title: string;
  message: string;
  affectedUsers?: number;
  data?: Record<string, unknown>;
}

export function useAdminAlerts() {
  return useQuery({
    queryKey: ["admin-alerts"],
    queryFn: async (): Promise<AdminAlert[]> => {
      const { data, error } = await invokeEdgeSafe<{ alerts?: AdminAlert[] }>("admin-alerts");

      // Função não implantada (not_found): degradação silenciosa — painel fica vazio,
      // não exibe tela de erro. Erros de rede/servidor ainda propagam normalmente.
      if (error) {
        if (error.kind === "not_found") return [];
        throw new Error(error.message);
      }
      return data?.alerts ?? [];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 10 * 60 * 1000, // Refetch every 10 minutes
  });
}
