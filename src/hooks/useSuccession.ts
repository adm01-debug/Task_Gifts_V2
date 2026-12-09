import { useQuery } from "@tanstack/react-query";
import { successionService } from "@/services/successionService";

export function useCriticalPositions() {
  return useQuery({
    queryKey: ["critical-positions"],
    queryFn: () => successionService.getCriticalPositions(),
    staleTime: 10 * 60 * 1000,
  });
}

export function useSuccessionPlan(positionId: string | null) {
  return useQuery({
    queryKey: ["succession-plan", positionId],
    queryFn: () => successionService.getSuccessionPlan(positionId!),
    enabled: !!positionId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSuccessionHealth() {
  return useQuery({
    queryKey: ["succession-health"],
    queryFn: () => successionService.getOverallSuccessionHealth(),
    staleTime: 10 * 60 * 1000,
  });
}
