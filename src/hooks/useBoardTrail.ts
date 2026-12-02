import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { boardTrailService } from "@/services/boardTrailService";

export function useBoardTrails() {
  return useQuery({
    queryKey: ["board-trails"],
    queryFn: () => boardTrailService.listTrails(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useBoardTrail(trailId: string | null) {
  return useQuery({
    queryKey: ["board-trail", trailId],
    queryFn: () => boardTrailService.getTrail(trailId as string),
    enabled: Boolean(trailId),
    staleTime: 5 * 60 * 1000,
  });
}

export function useBoardPlayerState(trailId: string | null) {
  return useQuery({
    queryKey: ["board-player-state", trailId],
    queryFn: () => boardTrailService.getPlayerState(trailId as string),
    enabled: Boolean(trailId),
  });
}

export function useAdvanceBoardTrail(trailId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dedupeKey: string) =>
      boardTrailService.advance(trailId as string, dedupeKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board-player-state", trailId] });
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
    },
  });
}

export function useAdminBoardTrails() {
  return useQuery({
    queryKey: ["board-trails", "admin"],
    queryFn: () => boardTrailService.listAllTrails(),
    staleTime: 60 * 1000,
  });
}

export function useBoardChallenge(challengeId: string | null) {
  return useQuery({
    queryKey: ["board-challenge", challengeId],
    queryFn: () => boardTrailService.getChallenge(challengeId as string),
    enabled: Boolean(challengeId),
    staleTime: 5 * 60 * 1000,
  });
}

export function useBoardLeaderboard(trailId: string | null, limit = 50) {
  return useQuery({
    queryKey: ["board-leaderboard", trailId, limit],
    queryFn: () => boardTrailService.getLeaderboard(trailId as string, limit),
    enabled: Boolean(trailId),
    staleTime: 60 * 1000,
  });
}

export function useBoardChallengeStats(trailId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["board-challenge-stats", trailId],
    queryFn: () => boardTrailService.getChallengeStats(trailId as string),
    enabled: Boolean(trailId) && enabled,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useResolveBoardChallenge(trailId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ optionId, dedupeKey }: { optionId: string; dedupeKey: string }) =>
      boardTrailService.resolveChallenge(trailId as string, optionId, dedupeKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board-player-state", trailId] });
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
    },
  });
}

export function useSaveBoardTrail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof boardTrailService.saveTrail>[0]) =>
      boardTrailService.saveTrail(input),
    onSuccess: (trailId) => {
      queryClient.invalidateQueries({ queryKey: ["board-trails"] });
      queryClient.invalidateQueries({ queryKey: ["board-trail", trailId] });
    },
  });
}

export function useDeleteBoardTrail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (trailId: string) => boardTrailService.deleteTrail(trailId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board-trails"] });
    },
  });
}

export function useStuckBoardPlayers(
  maxHours: number,
  trailId: string | null,
  enabled = true,
) {
  return useQuery({
    queryKey: ["board-stuck-players", maxHours, trailId],
    queryFn: () => boardTrailService.listStuckPlayers(maxHours, trailId),
    enabled,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useUnblockBoardPlayers() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ maxHours, trailId }: { maxHours: number; trailId: string | null }) =>
      boardTrailService.unblockPlayers(maxHours, trailId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board-stuck-players"] });
      queryClient.invalidateQueries({ queryKey: ["board-leaderboard"] });
    },
  });
}