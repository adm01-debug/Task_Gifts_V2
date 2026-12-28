import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { profilesService, type ProfileUpdate, type EconomyEvent } from "@/services/profilesService";
import { useAuth } from "./useAuth";
import { useSoundEffects } from "./useSoundEffects";
import { useAchievementNotification } from "@/contexts/AchievementNotificationContext";

export const profileKeys = {
  all: ["profiles"] as const,
  lists: () => [...profileKeys.all, "list"] as const,
  list: (filters: string) => [...profileKeys.lists(), { filters }] as const,
  details: () => [...profileKeys.all, "detail"] as const,
  detail: (id: string) => [...profileKeys.details(), id] as const,
  leaderboard: (limit: number) => [...profileKeys.all, "leaderboard", limit] as const,
  current: () => [...profileKeys.all, "current"] as const,
  publicByIds: (ids: string[]) =>
    [...profileKeys.all, "public", [...ids].sort().join(",")] as const,
};

/** Nomes e avatares para exibir em rankings, sem expor dados pessoais. */
export function useProfilesPublic(ids: string[]) {
  return useQuery({
    queryKey: profileKeys.publicByIds(ids),
    queryFn: () => profilesService.getPublicByIds(ids),
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
  });
}

export function useProfile(id: string) {
  return useQuery({
    queryKey: profileKeys.detail(id),
    queryFn: () => profilesService.getById(id),
    enabled: !!id,
    // Etapa 167: o saldo pode mudar fora desta aba (admin creditando, kudos em
    // outra aba). Sem o refetch no foco, a tela ficava com o numero antigo.
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

export function useCurrentProfile() {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: profileKeys.current(),
     queryFn: () => profilesService.getById(user?.id || ""),
    enabled: !!user?.id,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

/** `opcoes.enabled` permite carregar so quando a busca global abrir (etapa 172). */
export function useProfiles(opcoes?: { enabled?: boolean }) {
  return useQuery({
    queryKey: profileKeys.lists(),
    queryFn: () => profilesService.getAll(),
    enabled: opcoes?.enabled ?? true,
  });
}

export function useLeaderboard(limit = 10) {
  return useQuery({
    queryKey: profileKeys.leaderboard(limit),
    queryFn: () => profilesService.getLeaderboard(limit),
    staleTime: 30000, // 30 seconds - leaderboard can be slightly stale
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: ProfileUpdate }) =>
      profilesService.update(id, updates),
    onSuccess: (data) => {
      queryClient.setQueryData(profileKeys.detail(data.id), data);
      if (user?.id === data.id) {
        queryClient.setQueryData(profileKeys.current(), data);
      }
      queryClient.invalidateQueries({ queryKey: profileKeys.lists() });
      queryClient.invalidateQueries({ queryKey: profileKeys.leaderboard(10) });
    },
    // O chamador mostra o toast; declarar `onError` cala o aviso global (etapa 86).
    onError: () => {},
  });
}

export function useAddXp() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { playLevelUpSound, playXPSound } = useSoundEffects();
  const { triggerLevelUp } = useAchievementNotification();

  return useMutation({
    mutationFn: ({ id, kind, sourceId, bonus }: { id: string; kind: EconomyEvent["kind"]; sourceId: string; bonus?: number }) =>
      profilesService.addXp(id, 0, undefined, { kind, sourceId, bonus }),
    onSuccess: (data) => {
      queryClient.setQueryData(profileKeys.detail(data.profile.id), data.profile);
      if (user?.id === data.profile.id) {
        queryClient.setQueryData(profileKeys.current(), data.profile);
        
        // Play XP sound
        playXPSound();
        
        // Trigger level-up celebration if leveled up
        if (data.leveledUp && data.newLevel) {
          playLevelUpSound();
          triggerLevelUp(data.newLevel);
        }
      }
      queryClient.invalidateQueries({ queryKey: profileKeys.leaderboard(10) });
    },
  });
}

export function useAddCoins() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: ({ id, kind, sourceId }: { id: string; kind: EconomyEvent["kind"]; sourceId: string }) =>
      profilesService.addCoins(id, 0, { kind, sourceId }),
    onSuccess: (data) => {
      queryClient.setQueryData(profileKeys.detail(data.id), data);
      if (user?.id === data.id) {
        queryClient.setQueryData(profileKeys.current(), data);
      }
    },
  });
}

export function useIncrementStreak() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: (id: string) => profilesService.incrementStreak(id),
    onSuccess: (data) => {
      queryClient.setQueryData(profileKeys.detail(data.id), data);
      if (user?.id === data.id) {
        queryClient.setQueryData(profileKeys.current(), data);
      }
    },
  });
}
