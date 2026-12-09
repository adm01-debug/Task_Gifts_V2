import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { checkinsService, CheckinInsert } from "@/services/checkinsService";
import { toast } from "@/components/ui/sonner";

export function useCheckins() {
  const queryClient = useQueryClient();

  const templatesQuery = useQuery({
    queryKey: ["checkin-templates"],
    queryFn: () => checkinsService.getTemplates(),
  });

  const myCheckinsQuery = useQuery({
    queryKey: ["checkins", "mine"],
    queryFn: () => checkinsService.getMyCheckins(),
  });

  const upcomingQuery = useQuery({
    queryKey: ["checkins", "upcoming"],
    queryFn: () => checkinsService.getUpcomingCheckins(),
  });

  const createCheckinMutation = useMutation({
    mutationFn: (checkin: CheckinInsert) => checkinsService.createCheckin(checkin),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checkins"] });
      toast({ title: "Check-in agendado!" });
    },
    onError: () => {
      toast({ title: "Erro ao agendar check-in", variant: "destructive" });
    },
  });

  const completeCheckinMutation = useMutation({
    mutationFn: ({ id, responses, moodRating }: { id: string; responses: Record<string, string | number>; moodRating?: number }) =>
      checkinsService.completeCheckin(id, responses, moodRating),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checkins"] });
      toast({ title: "Check-in concluído! +50 XP" });
    },
    onError: () => {
      toast({ title: "Erro ao concluir check-in", variant: "destructive" });
    },
  });

  const addActionItemMutation = useMutation({
    mutationFn: ({ checkinId, item }: { checkinId: string; item: { text: string; completed: boolean; due_date?: string } }) =>
      checkinsService.addActionItem(checkinId, item),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checkins"] });
    },
  });

  const toggleActionItemMutation = useMutation({
    mutationFn: ({ checkinId, itemId }: { checkinId: string; itemId: string }) =>
      checkinsService.toggleActionItem(checkinId, itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checkins"] });
    },
  });

  return {
    templates: templatesQuery.data ?? [],
    checkins: myCheckinsQuery.data ?? [],
    upcomingCheckins: upcomingQuery.data ?? [],
    isLoading: myCheckinsQuery.isLoading,
    isError: myCheckinsQuery.isError,
    refetch: () => {
      void myCheckinsQuery.refetch();
      void upcomingQuery.refetch();
      void templatesQuery.refetch();
    },
    createCheckin: createCheckinMutation.mutate,
    completeCheckin: completeCheckinMutation.mutate,
    addActionItem: addActionItemMutation.mutate,
    toggleActionItem: toggleActionItemMutation.mutate,
    isCreating: createCheckinMutation.isPending,
  };
}

/**
 * Check-ins concluidos de um colaborador, mais recentes primeiro.
 * `checkinsService.getCheckinHistory` existia sem chamador: o gestor via o
 * check-in aberto e nada do historico da pessoa.
 */
export function useCheckinHistory(employeeId: string | null | undefined, limit = 5) {
  const historyQuery = useQuery({
    queryKey: ["checkins", "historico", employeeId, limit],
    queryFn: () => checkinsService.getCheckinHistory(employeeId as string, limit),
    enabled: Boolean(employeeId),
  });

  return {
    history: historyQuery.data ?? [],
    isLoading: historyQuery.isLoading,
    isError: historyQuery.isError,
    refetch: () => void historyQuery.refetch(),
  };
}
