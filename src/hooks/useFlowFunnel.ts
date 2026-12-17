import { useQuery } from "@tanstack/react-query";
import { carregarFunil, resumirFunil, type ResumoDeFluxo } from "@/services/flowService";

const CHAVE = (dias: number) => ["ux", "flow-funnel", dias] as const;

/**
 * Funil dos fluxos instrumentados (etapa 199): le `ux_flow_events` do periodo
 * e devolve conclusao, erro e mediana de tempo por fluxo.
 */
export function useFlowFunnel(dias: number) {
  return useQuery<ResumoDeFluxo[]>({
    queryKey: CHAVE(dias),
    queryFn: async () => {
      const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
      return resumirFunil(await carregarFunil(desde));
    },
    staleTime: 60_000,
  });
}
