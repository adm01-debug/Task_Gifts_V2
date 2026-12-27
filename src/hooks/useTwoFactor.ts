import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { twoFactorService, TwoFactorSetupData } from "@/services/twoFactorService";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/errorMessages";

export function useTwoFactor() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ["two-factor-settings", user?.id],
    queryFn: () => twoFactorService.getSettings(user!.id),
    enabled: !!user?.id,
    // O gate do segundo fator consulta isto a cada rota protegida: sem cache
    // seria uma RPC por navegação. As mutations invalidam ao ativar/desativar.
    staleTime: 60_000,
  });

  const setupMutation = useMutation({
    mutationFn: async (): Promise<TwoFactorSetupData> => {
      if (!user?.id || !user?.email) {
        throw new Error("Sessão expirada. Entre novamente para continuar.");
      }
      return twoFactorService.setupTwoFactor(user.id, user.email);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? getErrorMessage(err) : "Erro ao configurar 2FA");
    },
  });

  const verifyAndEnableMutation = useMutation({
    mutationFn: async (token: string) => {
      if (!user?.id) throw new Error("Sessão expirada. Entre novamente para continuar.");
      return twoFactorService.verifyAndEnable(user.id, token);
    },
    onSuccess: (success) => {
      if (success) {
        queryClient.invalidateQueries({ queryKey: ["two-factor-settings"] });
        toast.success("2FA ativado com sucesso!");
      } else {
        toast.error("Código inválido");
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? getErrorMessage(err) : "Erro ao verificar código");
    },
  });

  const disableMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error("Sessão expirada. Entre novamente para continuar.");
      return twoFactorService.disable(user.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["two-factor-settings"] });
      toast.success("2FA desativado");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? getErrorMessage(err) : "Erro ao desativar 2FA");
    },
  });

  const verifyTokenMutation = useMutation({
    mutationFn: async ({ userId, token, padraoSem2FA }: { userId: string; token: string; padraoSem2FA?: "liberar" | "negar" }) => {
      return twoFactorService.verifyToken(userId, token, padraoSem2FA ?? "negar");
    },
    onSuccess: (ok) => {
      // O servidor marcou esta sessão como verificada; sem revalidar, o gate
      // continuaria pedindo o código até o cache expirar.
      if (ok) queryClient.invalidateQueries({ queryKey: ["two-factor-settings"] });
    },
  });

  return {
    settings: settingsQuery.data,
    isLoading: settingsQuery.isLoading,
    isError: settingsQuery.isError,
    /** Consulta parada por falta de conexão: não há resposta a caminho. */
    isPaused: settingsQuery.fetchStatus === "paused",
    refetch: settingsQuery.refetch,
    isEnabled: settingsQuery.data?.is_enabled ?? false,
    setup: setupMutation.mutateAsync,
    isSettingUp: setupMutation.isPending,
    setupData: setupMutation.data,
    verifyAndEnable: verifyAndEnableMutation.mutate,
    isVerifying: verifyAndEnableMutation.isPending,
    disable: disableMutation.mutate,
    isDisabling: disableMutation.isPending,
    verifyToken: verifyTokenMutation.mutateAsync,
    isVerifyingToken: verifyTokenMutation.isPending,
    checkTwoFactorEnabled: twoFactorService.isTwoFactorEnabled,
  };
}
