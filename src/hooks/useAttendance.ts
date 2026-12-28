import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { attendanceService, AttendanceRecord, CheckInResult } from "@/services/attendanceService";
import { useAuth } from "./useAuth";
import { toast } from "sonner";
import { logger } from "@/services/loggingService";
import { format, parseISO } from "date-fns";
import { getErrorMessage } from "@/lib/errorMessages";

export const attendanceKeys = {
  all: ['attendance'] as const,
  settings: () => [...attendanceKeys.all, 'settings'] as const,
  streak: (userId: string) => [...attendanceKeys.all, 'streak', userId] as const,
  today: (userId: string) => [...attendanceKeys.all, 'today', userId] as const,
  recent: (userId: string, days: number) => [...attendanceKeys.all, 'recent', userId, days] as const,
  team: (date?: string) => [...attendanceKeys.all, 'team', date] as const,
  leaderboard: () => [...attendanceKeys.all, 'leaderboard'] as const,
};

export function useAttendanceSettings(departmentId?: string) {
  return useQuery({
    queryKey: [...attendanceKeys.settings(), departmentId],
    queryFn: () => attendanceService.getSettings(departmentId),
  });
}

export function useUserStreak() {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: attendanceKeys.streak(user?.id || ''),
    queryFn: () => attendanceService.getUserStreak(user?.id || ''),
    enabled: !!user?.id,
  });
}

export function useTodayAttendance() {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: attendanceKeys.today(user?.id || ''),
    queryFn: () => attendanceService.getTodayRecord(user?.id || ''),
    enabled: !!user?.id,
  });
}

export function useRecentAttendance(days: number = 7) {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: attendanceKeys.recent(user?.id || '', days),
    queryFn: () => attendanceService.getRecentRecords(user?.id || '', days),
    enabled: !!user?.id,
  });
}

/** Mensagem de erro que diz que nada foi gravado e oferece tentar de novo. */
function avisarFalhaDoPonto(acao: "entrada" | "saída", error: unknown, tentar: () => void) {
  const mensagem = error instanceof Error ? error.message : "";
  const semRede =
    typeof navigator !== "undefined" && navigator.onLine === false
      ? true
      : /network|fetch|conex/i.test(mensagem);
  toast.error(
    semRede
      ? `Sem conexão — seu registro de ${acao} não foi gravado.`
      : `Não registramos seu ${acao} de hoje. Nada foi gravado.`,
    {
      description: semRede ? "Assim que o sinal voltar, tente de novo." : mensagem ? getErrorMessage(error) : undefined,
      duration: 8000,
      action: { label: "Tentar de novo", onClick: () => tentar() },
    }
  );
}

const horaDoServidor = (iso: string | null | undefined) =>
  iso ? format(parseISO(iso), "HH:mm") : format(new Date(), "HH:mm");

export function useCheckIn() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (): Promise<CheckInResult> => {
      if (!user?.id) throw new Error("Sessão expirada. Entre novamente para continuar.");
      return attendanceService.checkIn(user.id);
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.all });
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
      queryClient.invalidateQueries({ queryKey: ['combo'] });

      // Etapa 117: o aviso mostra a hora que o servidor gravou, o XP e a sequência.
      const hora = horaDoServidor(result.record?.check_in);
      if (result.isPunctual) {
        const comboText = result.bonusXp > 0
          ? ` (${result.xpEarned - result.bonusXp} + ${result.bonusXp} combo ${result.comboMultiplier}x)`
          : '';
        const streakText = result.newStreak > 0 ? ` Sequência: ${result.newStreak} ${result.newStreak === 1 ? "dia" : "dias"}.` : '';
        toast.success(
          result.streakMilestoneReached
            ? `Entrada registrada às ${hora}. Você soma +${result.xpEarned} XP e bateu o marco de ${result.newStreak} dias de sequência!`
            : `Entrada registrada às ${hora}. Você soma +${result.xpEarned} XP${comboText}.${streakText}`,
          { duration: 5000 }
        );
      } else {
        toast.warning(
          `Entrada registrada às ${hora}, ${result.lateMinutes} min depois do horário. O ponto está gravado — a sequência de pontualidade recomeça do zero.`,
          { duration: 6000 }
        );
      }
    },
    onError: (error) => {
      avisarFalhaDoPonto("entrada", error, () => mutation.mutate());
      logger.apiError("checkIn", error, "Attendance");
    },
  });

  return mutation;
}

export function useCheckOut() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (): Promise<AttendanceRecord | null> => {
      if (!user?.id) throw new Error("Sessão expirada. Entre novamente para continuar.");
      return attendanceService.checkOut(user.id);
    },
    onSuccess: (result) => {
      if (result) {
        queryClient.invalidateQueries({ queryKey: attendanceKeys.all });
        const saida = horaDoServidor(result.check_out);
        const minutos =
          result.check_in && result.check_out
            ? Math.max(0, Math.round((new Date(result.check_out).getTime() - new Date(result.check_in).getTime()) / 60000))
            : null;
        const trabalhado =
          minutos === null ? "" : `${Math.floor(minutos / 60)}h${String(minutos % 60).padStart(2, "0")} hoje.`;
        toast.success(`Saída registrada às ${saida}`, {
          description: trabalhado ? `Você trabalhou ${trabalhado}` : undefined,
          duration: 6000,
        });
      } else {
        toast.info('Nenhuma entrada registrada hoje');
      }
    },
    onError: (error) => {
      avisarFalhaDoPonto("saída", error, () => mutation.mutate());
      logger.apiError("checkOut", error, "Attendance");
    },
  });

  return mutation;
}

export function useTeamAttendance(date?: string, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.team(date),
    queryFn: () => attendanceService.getTeamAttendance(date),
    enabled,
  });
}

export function useStreakLeaderboard(limit: number = 10) {
  return useQuery({
    queryKey: attendanceKeys.leaderboard(),
    queryFn: () => attendanceService.getStreakLeaderboard(limit),
  });
}
