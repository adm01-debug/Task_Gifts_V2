import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { moodTrackerService, MoodInsert } from "@/services/moodTrackerService";
import { toast } from "@/components/ui/sonner";

type OpcoesMoodTracker = {
  /** Janela do historico pessoal, em dias (default 30). */
  diasHistorico?: number;
  /** Janela das estatisticas de equipe e do humor medio, em dias (default 7). */
  diasEquipe?: number;
};

export function useMoodTracker(opcoes: OpcoesMoodTracker = {}) {
  const diasHistorico = opcoes.diasHistorico ?? 30;
  const diasEquipe = opcoes.diasEquipe ?? 7;
  const queryClient = useQueryClient();

  const todayMoodQuery = useQuery({
    queryKey: ["mood", "today"],
    queryFn: () => moodTrackerService.getTodayMood(),
  });

  const historyQuery = useQuery({
    queryKey: ["mood", "history", diasHistorico],
    queryFn: () => moodTrackerService.getMyMoodHistory(diasHistorico),
  });

  const averageMoodQuery = useQuery({
    queryKey: ["mood", "average", diasEquipe],
    queryFn: () => moodTrackerService.getAverageMood(diasEquipe),
  });

  const teamStatsQuery = useQuery({
    queryKey: ["mood", "team-stats", diasEquipe],
    queryFn: () => moodTrackerService.getTeamMoodStats(undefined, diasEquipe),
  });

  const submitMoodMutation = useMutation({
    mutationFn: (entry: MoodInsert) => moodTrackerService.submitMood(entry),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mood"] });
      toast({ title: "Humor registrado! +10 XP" });
    },
    onError: () => {
      toast({ title: "Erro ao registrar humor", variant: "destructive" });
    },
  });

  return {
    todayMood: todayMoodQuery.data,
    moodHistory: historyQuery.data ?? [],
    averageMood: averageMoodQuery.data ?? 0,
    teamStats: teamStatsQuery.data ?? [],
    isLoading: todayMoodQuery.isLoading,
    submitMood: submitMoodMutation.mutate,
    isSubmitting: submitMoodMutation.isPending,
    hasRecordedToday: !!todayMoodQuery.data,
    getMoodEmoji: moodTrackerService.getMoodEmoji,
    getMoodColor: moodTrackerService.getMoodColor,
  };
}
