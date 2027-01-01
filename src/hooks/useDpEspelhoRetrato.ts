import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface DpEspelhoRetrato {
  origem: string;
  departamentos: number;
  cargos: number;
  cargos_ativos: number;
  colaboradores: number;
  colaboradores_ativos: number;
  atualizado_em: string | null;
  ultima_execucao: {
    id: number;
    resultado: string;
    concluido_em: string | null;
    erro: string | null;
  } | null;
}

/**
 * E237: retrato do espelho do Departamento Pessoal (so leitura).
 * Devolve de onde vem o dado (DP), a ultima atualizacao e as contagens.
 * Funcao no banco: public.dp_espelho_retrato (20261306090000).
 */
export function useDpEspelhoRetrato() {
  return useQuery({
    queryKey: ["dp-espelho-retrato"],
    queryFn: async (): Promise<DpEspelhoRetrato> => {
      const { data, error } = await supabase.rpc("dp_espelho_retrato");
      if (error) throw error;
      return data as unknown as DpEspelhoRetrato;
    },
    staleTime: 60_000,
    retry: false,
  });
}