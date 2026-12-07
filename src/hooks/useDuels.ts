import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { tratarStatusRealtime } from "@/lib/realtimeStatus";
import { duelsService, DuelWithProfiles } from "@/services/duelsService";
import { toast } from "sonner";
import { showErrorToast } from "@/lib/errorMessages";
import { showUndoToast } from "@/components/UndoToast";

export const duelKeys = {
  all: ["duels"] as const,
  user: (userId: string) => [...duelKeys.all, "user", userId] as const,
  active: (userId: string) => [...duelKeys.all, "active", userId] as const,
  opponents: (userId: string) => [...duelKeys.all, "opponents", userId] as const,
};

export function useUserDuels(userId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;

    const invalidar = () => {
      // duelKeys.all cobre user/active/opponents: a lista de "todos os duelos
      // ativos" também para de depender de polling de 30 s.
      queryClient.invalidateQueries({ queryKey: duelKeys.all });
    };

    // Sem filtro, todo mundo recebia TODO duelo da organização e revalidava as
    // queries à toa. O padrão de dois .on (desafiante e desafiado) é o mesmo já
    // usado em useWeeklyChallenge.ts:145. O nome do canal leva o usuário para
    // duas telas abertas não compartilharem assinatura.
    const channel = supabase
      .channel(`duels:${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "direct_duels", filter: `challenger_id=eq.${userId}` },
        invalidar,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "direct_duels", filter: `opponent_id=eq.${userId}` },
        invalidar,
      )
      .subscribe(tratarStatusRealtime("duels", invalidar));

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);

  return useQuery<DuelWithProfiles[]>({
    queryKey: duelKeys.user(userId || ""),
    queryFn: () => duelsService.getUserDuels(userId!),
    enabled: !!userId,
  });
}

export function useActiveDuel(userId: string | undefined) {
  return useQuery<DuelWithProfiles | null>({
    queryKey: duelKeys.active(userId || ""),
    queryFn: () => duelsService.getActiveDuel(userId!),
    enabled: !!userId,
  });
}

export function useActiveDuels() {
  return useQuery<DuelWithProfiles[]>({
    queryKey: [...duelKeys.all, "all-active"],
    queryFn: () => duelsService.getAllActiveDuels(),
  });
}

export function usePotentialOpponents(userId: string | undefined) {
  return useQuery({
    queryKey: duelKeys.opponents(userId || ""),
    queryFn: () => duelsService.getPotentialOpponents(userId!),
    enabled: !!userId,
  });
}

export function useCreateDuel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      challengerId,
      opponentId,
      durationHours,
      message,
    }: {
      challengerId: string;
      opponentId: string;
      durationHours?: number;
      message?: string;
    }) => duelsService.createDuel(challengerId, opponentId, durationHours, message),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: duelKeys.user(variables.challengerId) });
      queryClient.invalidateQueries({ queryKey: duelKeys.active(variables.challengerId) });
      toast.success("Desafio enviado!", { description: "Aguardando resposta do oponente" });
    },
    onError: (error: Error) => {
      showErrorToast(error, "criar desafio");
    },
  });
}

export function useAcceptDuel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ duelId }: { duelId: string; userId: string }) =>
      duelsService.acceptDuel(duelId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: duelKeys.all });
      toast.success("Duelo aceito!", { description: "Que vença o melhor!" });
    },
    onError: (error: Error) => {
      showErrorToast(error, "aceitar duelo");
    },
  });
}

export interface OfertaDuelo {
  /** Nome do adversário para o aviso de sucesso e de desfazer. */
  oponente?: string;
}

/**
 * Recusar e cancelar compartilham o mesmo caminho de segurança (etapa 124):
 * uma única tentativa, sem diálogo, com desfazer que confere o estado atual
 * no servidor antes de restaurar.
 */
export function useDuelReverso(acao: "recusar" | "cancelar", oponente: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ duelId, userId }: { duelId: string; userId: string }) => {
      const resultado = acao === "recusar"
        ? await duelsService.declineDuel(duelId)
        : await duelsService.cancelDuel(duelId);
      queryClient.invalidateQueries({ queryKey: duelKeys.all });
      const verbo = acao === "recusar" ? "recusado" : "cancelado";
      showUndoToast({
        message: `Duelo com ${oponente} ${verbo}`,
        undoneMessage: `Duelo com ${oponente} restaurado`,
        onUndo: async () => {
          await duelsService.restoreDuel(duelId, acao, userId);
          queryClient.invalidateQueries({ queryKey: duelKeys.all });
        },
      });
      return resultado;
    },
    onError: (error: Error) => {
      showErrorToast(error, acao === "recusar" ? "recusar duelo" : "cancelar duelo");
    },
  });
}

export function useDeclineDuel({ oponente = "" }: OfertaDuelo = {}) {
  return useDuelReverso("recusar", oponente);
}

export function useCancelDuel({ oponente = "" }: OfertaDuelo = {}) {
  return useDuelReverso("cancelar", oponente);
}
