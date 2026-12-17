import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { openLuckyDrop, contarAberturasDoDia } from "@/services/luckyDropService";
import { profileKeys } from "./useProfiles";

export const luckyDropKeys = {
  all: ["lucky-drop"] as const,
  aberturasHoje: () => [...luckyDropKeys.all, "aberturas-hoje"] as const,
};

export function useAberturasDoLuckyDropHoje() {
  return useQuery({
    queryKey: luckyDropKeys.aberturasHoje(),
    queryFn: contarAberturasDoDia,
    staleTime: 30_000,
  });
}

/**
 * Abre o drop no servidor. O credito de XP/moedas ja acontece dentro da RPC,
 * entao aqui so resta atualizar o perfil e a contagem do dia.
 */
export function useAbrirLuckyDrop() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: openLuckyDrop,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: profileKeys.all });
      queryClient.invalidateQueries({ queryKey: luckyDropKeys.aberturasHoje() });
    },
  });
}
