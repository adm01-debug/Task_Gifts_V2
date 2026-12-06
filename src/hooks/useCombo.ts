import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { comboService, COMBO_TIERS } from "@/services/comboService";

export const comboKeys = {
  today: (userId: string) => ["combo", "today", userId] as const,
  history: (userId: string) => ["combo", "history", userId] as const,
};

// Store for tier-up explosion trigger
let _tierUpCallback: ((tier: number) => void) | null = null;

export function setTierUpCallback(callback: ((tier: number) => void) | null) {
  _tierUpCallback = callback;
}

export function useTodayCombo() {
  const { user } = useAuth();

  return useQuery({
    queryKey: comboKeys.today(user?.id || ""),
    queryFn: async () => {
      if (!user?.id) return null;

      let combo = await comboService.getTodayCombo(user.id);

      if (!combo) {
        combo = await comboService.initTodayCombo(user.id);
      }

      return combo;
    },
    enabled: !!user?.id,
    refetchInterval: 30000,
  });
}

export function useComboHistory(days: number = 7) {
  const { user } = useAuth();

  return useQuery({
    queryKey: comboKeys.history(user?.id || ""),
    queryFn: async () => {
      if (!user?.id) return [];
      return comboService.getComboHistory(user.id, days);
    },
    enabled: !!user?.id,
  });
}

export { COMBO_TIERS };
