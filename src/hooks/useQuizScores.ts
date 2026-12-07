import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { quizService, DailyRankingEntry, QuizScore } from "@/services/quizService";
import { supabase } from "@/integrations/supabase/client";
import { useEffect } from "react";
import { diaLocal } from "@/lib/diaLocal";

const quizKeys = {
  all: ['quiz'] as const,
  dailyRanking: (date?: string) => [...quizKeys.all, 'daily-ranking', date || 'today'] as const,
  userToday: () => [...quizKeys.all, 'user-today'] as const,
};

export function useDailyQuizRanking(date?: string) {
  const queryClient = useQueryClient();

  const query = useQuery<DailyRankingEntry[]>({
    queryKey: quizKeys.dailyRanking(date),
    queryFn: () => quizService.getDailyRanking(date),
    // Sem polling: quiz_scores esta na publicacao supabase_realtime
    // (supabase/migrations/20251213171434_dabd207a-b167-48b9-a861-71fce112982e.sql:34)
    // e o canal abaixo invalida a query a cada INSERT. O refetch de 30s so
    // repetia a mesma consulta para todo mundo com o ranking aberto.
  });

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel('quiz-scores-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'quiz_scores',
          // O placar e' do dia: sem filtro, todo placar de qualquer data
          // revalidava o ranking de hoje (etapa 30).
          filter: `played_at=eq.${date ?? diaLocal()}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: quizKeys.dailyRanking(date) });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, date]);

  return query;
}

export function useUserTodayScores() {
  return useQuery<QuizScore[]>({
    queryKey: quizKeys.userToday(),
    queryFn: quizService.getUserTodayScores,
  });
}

export function useSaveQuizScore() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: quizService.saveScore,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quizKeys.all });
    },
  });
}
