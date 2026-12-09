import { useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/sonner";
import { profileKeys, useCurrentProfile } from "./useProfiles";
import {
  attendanceKeys,
  useAttendanceSettings,
  useCheckIn,
  useRecentAttendance,
  useTodayAttendance,
} from "./useAttendance";
import type { DailyReward } from "@/components/ui/daily-login-bonus";
import type { StreakData } from "@/components/ui/streak-tracker";
import {
  atividadeDaSemana,
  BONUS_DO_SETIMO_DIA,
  diasDoBonusDiario,
  MARCOS_DE_STREAK,
  proximoMarcoDoStreak,
  recompensaDoDia,
} from "@/lib/dashboard/adaptadoresDosWidgets";

export const goalsKeys = {
  all: ["goals"] as const,
};

function mensagemDoErro(erro: unknown): string {
  return erro instanceof Error && erro.message ? erro.message : "Tente novamente em instantes.";
}

export function useStreakDoDashboard(): StreakData {
  const { data: perfil } = useCurrentProfile();
  const { data: registros } = useRecentAttendance(7);

  return useMemo(() => {
    const atual = perfil?.streak ?? 0;
    return {
      currentStreak: atual,
      bestStreak: Math.max(perfil?.best_streak ?? 0, atual),
      lastActiveDate: perfil?.last_access_at ?? registros?.[0]?.check_in ?? "",
      weeklyActivity: atividadeDaSemana(registros ?? []),
      milestones: MARCOS_DE_STREAK,
      nextMilestone: proximoMarcoDoStreak(atual, MARCOS_DE_STREAK),
    };
  }, [perfil, registros]);
}

/**
 * Bonus diario do dashboard: e o proprio check-in. O servidor decide o valor,
 * a pontualidade e a sequencia (`attendance_check_in`); aqui so marcamos quais
 * slots da semana ja foram pagos e qual esta em aberto hoje.
 */
export function useBonusDiarioDoDashboard() {
  const { data: perfil } = useCurrentProfile();
  const { data: registros, isLoading } = useRecentAttendance(BONUS_DO_SETIMO_DIA);
  const { data: hoje } = useTodayAttendance();
  const { data: settings } = useAttendanceSettings();
  const checkIn = useCheckIn();
  const queryClient = useQueryClient();
  const { slotDeHoje, slotsPagos } = useMemo(
    () => diasDoBonusDiario({ registros: registros ?? [] }),
    [registros],
  );

  const rewards = useMemo<DailyReward[]>(() => {
    const xpDoDia = settings?.xp_punctual_checkin ?? 0;
    return Array.from({ length: BONUS_DO_SETIMO_DIA }, (_, indice) => {
      const dia = indice + 1;
      const plano = recompensaDoDia(dia);
      const pago = slotsPagos.includes(dia);
      return {
        day: dia,
        // O valor pago e o do servidor (`attendance_settings.xp_punctual_checkin`).
        xp: xpDoDia,
        coins: 0,
        special: plano.marco ? "Semana completa" : undefined,
        claimed: pago,
        available: !pago && !hoje && dia === slotDeHoje,
        isMilestone: plano.marco,
      };
    });
  }, [settings, slotsPagos, slotDeHoje, hoje]);

  const resgate = useMutation({
    mutationFn: () => checkIn.mutateAsync(),
    onSuccess: () => {
      // O ponto mexe em XP, sequencia e metas: invalida as chaves reais desses hooks.
      queryClient.invalidateQueries({ queryKey: profileKeys.all });
      queryClient.invalidateQueries({ queryKey: attendanceKeys.all });
      queryClient.invalidateQueries({ queryKey: goalsKeys.all });
    },
    onError: (erro) => {
      toast({ title: "Nao foi possivel registrar o ponto", description: mensagemDoErro(erro), variant: "destructive" });
    },
  });

  return {
    currentStreak: perfil?.streak ?? 0,
    rewards,
    carregando: isLoading,
    resgatar: () => resgate.mutate(),
    resgatando: resgate.isPending,
  };
}
