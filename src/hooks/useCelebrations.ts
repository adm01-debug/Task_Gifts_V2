import { useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { celebrationsService, CelebrationInsert } from "@/services/celebrationsService";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/components/ui/sonner";

export function useCelebrations() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const jaGerouEsteAno = useRef(false);

  const upcomingQuery = useQuery({
    queryKey: ["celebrations", "upcoming"],
    queryFn: () => celebrationsService.getUpcomingCelebrations(),
  });

  const myCelebrationsQuery = useQuery({
    queryKey: ["celebrations", "mine"],
    queryFn: () => celebrationsService.getMyCelebrations(),
  });

  const todayQuery = useQuery({
    queryKey: ["celebrations", "today"],
    queryFn: () => celebrationsService.getTodayCelebrations(),
  });

  const createCelebrationMutation = useMutation({
    mutationFn: (celebration: CelebrationInsert) => celebrationsService.createCelebration(celebration),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["celebrations"] });
      toast({ title: "Celebração criada!" });
    },
    onError: () => {
      toast({ title: "Erro ao criar celebração", variant: "destructive" });
    },
  });

  const generateAnnualMutation = useMutation({
    mutationFn: (userId: string) => celebrationsService.generateAnnualCelebrations(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["celebrations"] });
    },
  });
  const { mutate: gerarCelebracoesDoAno } = generateAnnualMutation;

  const claimRewardMutation = useMutation({
    mutationFn: (celebrationId: string) => celebrationsService.claimCelebrationReward(celebrationId),
    onSuccess: (resultado) => {
      queryClient.invalidateQueries({ queryKey: ["celebrations"] });
      if (resultado.status === "creditado") {
        toast({ title: `+${resultado.xp} XP e +${resultado.coins} Coins creditados!` });
      } else if (resultado.status === "ja_creditado") {
        toast({ title: "Prêmio já creditado" });
      } else if (resultado.status === "sem_premio") {
        toast({ title: "Esta celebração não paga prêmio" });
      } else {
        toast({ title: "Não foi possível resgatar o prêmio", variant: "destructive" });
      }
    },
    onError: () => {
      toast({ title: "Erro ao resgatar o prêmio", variant: "destructive" });
    },
  });

  // Aniversário e tempo de casa do ano corrente não tinham gatilho: dependiam de
  // alguém abrir o painel de admin. Aqui cada sessão garante o próprio ano uma vez.
  useEffect(() => {
    if (!user?.id || jaGerouEsteAno.current) return;
    jaGerouEsteAno.current = true;
    gerarCelebracoesDoAno(user.id);
  }, [user?.id, gerarCelebracoesDoAno]);

  return {
    upcomingCelebrations: upcomingQuery.data ?? [],
    myCelebrations: myCelebrationsQuery.data ?? [],
    todayCelebrations: todayQuery.data ?? [],
    isLoading: upcomingQuery.isLoading,
    createCelebration: createCelebrationMutation.mutate,
    isCreating: createCelebrationMutation.isPending,
    generateAnnualCelebrations: generateAnnualMutation.mutate,
    isGenerating: generateAnnualMutation.isPending,
    claimReward: claimRewardMutation.mutate,
    isClaimingReward: claimRewardMutation.isPending,
  };
}
