import { useQuery } from "@tanstack/react-query";
import { contarItensAdmin } from "@/services/adminContadoresService";

export const contadoresAdminKeys = {
  all: ["admin", "contadores"] as const,
};

/**
 * Totais do cabeçalho do painel admin.
 *
 * `enabled` serve para o painel só buscar quando a aba "overview" está aberta;
 * nas demais abas os números não aparecem.
 */
export function useContadoresAdmin(opcoes?: { enabled?: boolean }) {
  return useQuery({
    queryKey: contadoresAdminKeys.all,
    queryFn: contarItensAdmin,
    enabled: opcoes?.enabled ?? true,
    staleTime: 60_000,
  });
}
