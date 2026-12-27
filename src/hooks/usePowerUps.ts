import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { powerUpService } from "@/services/powerUpService";
import { profileKeys } from "./useProfiles";
import { useAuth } from "./useAuth";
import { getErrorMessage } from "@/lib/errorMessages";

export const powerUpKeys = {
  all: ["power-ups"] as const,
  catalog: () => [...powerUpKeys.all, "catalog"] as const,
  active: (userId: string | null) => [...powerUpKeys.all, "active", userId] as const,
};

export function usePowerUpCatalog() {
  return useQuery({
    queryKey: powerUpKeys.catalog(),
    queryFn: () => powerUpService.getCatalog(),
    // O catalogo muda so quando o admin edita; o saldo muda muito mais.
    staleTime: 5 * 60_000,
  });
}

export function useActivePowerUp() {
  const { user } = useAuth();
  return useQuery({
    queryKey: powerUpKeys.active(user?.id ?? null),
    queryFn: () => powerUpService.getActive(),
    enabled: !!user?.id,
    // O banner mostra a contagem restante: sem isso ele so atualiza ao recarregar.
    staleTime: 15_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useActivatePowerUp() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: (slug: string) => powerUpService.activate(slug),
    onSuccess: (ativacao) => {
      void queryClient.invalidateQueries({ queryKey: powerUpKeys.all });
      // O saldo de moedas vem do perfil: sem invalidar, o header segue com o valor antigo.
      if (user?.id) {
        void queryClient.invalidateQueries({ queryKey: profileKeys.detail(user.id) });
      }
      void queryClient.invalidateQueries({ queryKey: profileKeys.current() });
      toast.success(`${ativacao.power_up.name} ativado: ${ativacao.multiplier}x de XP.`);
    },
    onError: (error: Error) => {
      toast.error(getErrorMessage(error));
    },
  });
}
