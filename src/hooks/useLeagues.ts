import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo } from "react";
import { leaguesService, League } from "@/services/leaguesService";
import { supabase } from "@/integrations/supabase/client";
import { tratarStatusRealtime } from "@/lib/realtimeStatus";
import { toast } from "@/components/ui/sonner";

// A página de ligas e o card usam o hook ao mesmo tempo. O realtime-js devolve o
// canal já inscrito quando o nome repete, e o `.on` seguinte lança: cada
// assinatura precisa do próprio nome.
let canaisAbertos = 0;

export function useLeagues() {
  const queryClient = useQueryClient();

  const leaguesQuery = useQuery({
    queryKey: ["leagues"],
    queryFn: () => leaguesService.getAllLeagues(),
  });

  const myLeagueQuery = useQuery({
    queryKey: ["leagues", "mine"],
    queryFn: () => leaguesService.getMyLeague(),
    retry: 1,
  });

  const leaderboardQuery = useQuery({
    queryKey: ["leagues", "leaderboard"],
    queryFn: async () => {
      const myLeague = await leaguesService.getMyLeague();
      if (!myLeague) return [];
      return leaguesService.getLeagueLeaderboard(myLeague.league_id);
    },
    enabled: !!myLeagueQuery.data,
    retry: 1,
  });

  const historyQuery = useQuery({
    queryKey: ["leagues", "history"],
    queryFn: () => leaguesService.getMyLeagueHistory(),
  });

  // Posição e total reais: o placar traz só os 50 primeiros. A chave fica sob a
  // do placar para as mesmas invalidações valerem.
  const minhaLinha = myLeagueQuery.data;
  const colocacaoQuery = useQuery({
    queryKey: ["leagues", "leaderboard", "colocacao", minhaLinha?.league_id, minhaLinha?.weekly_xp],
    queryFn: () => leaguesService.getColocacao(minhaLinha!),
    enabled: !!minhaLinha,
    retry: 1,
  });

  // Realtime da minha liga
  const minhaLigaId = myLeagueQuery.data?.league_id;
  const meuId = myLeagueQuery.data?.user_id;
  useEffect(() => {
    let ativo = true;
    const channel = supabase
      .channel(`${minhaLigaId ? `league-realtime:${minhaLigaId}` : 'league-realtime'}:${++canaisAbertos}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_leagues',
          // Sem filtro, movimento de membro em QUALQUER liga invalidava a
          // minha liga e o placar. Ate' saber qual e' a minha, assina sem
          // filtro e o efeito reassina quando a liga chega (etapa 30).
          ...(minhaLigaId ? { filter: `league_id=eq.${minhaLigaId}` } : {}),
        },
        () => {
          // Invalidar queries quando houver mudanças
          queryClient.invalidateQueries({ queryKey: ["leagues", "mine"] });
          queryClient.invalidateQueries({ queryKey: ["leagues", "leaderboard"] });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'league_history',
          ...(meuId ? { filter: `user_id=eq.${meuId}` } : {}),
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["leagues", "history"] });
          // Promovido ou rebaixado, minha linha sai do filtro `league_id` da
          // liga antiga: é o histórico que avisa da troca.
          queryClient.invalidateQueries({ queryKey: ["leagues", "mine"] });
          queryClient.invalidateQueries({ queryKey: ["leagues", "leaderboard"] });
        }
      )
      .subscribe(
        tratarStatusRealtime("leagues", () => {
          queryClient.invalidateQueries({ queryKey: ["leagues", "mine"] });
          queryClient.invalidateQueries({ queryKey: ["leagues", "leaderboard"] });
          queryClient.invalidateQueries({ queryKey: ["leagues", "history"] });
        }, () => ativo)
      );

    return () => {
      ativo = false;
      supabase.removeChannel(channel);
    };
  }, [queryClient, minhaLigaId, meuId]);

  const createLeagueMutation = useMutation({
    mutationFn: (league: Omit<League, 'id' | 'created_at'>) => leaguesService.createLeague(league),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leagues"] });
      toast({ title: "Liga criada com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao criar liga", variant: "destructive" });
    },
  });

  const updateLeagueMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Omit<League, 'id' | 'created_at'>> }) => 
      leaguesService.updateLeague(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leagues"] });
      toast({ title: "Liga atualizada com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao atualizar liga", variant: "destructive" });
    },
  });

  const deleteLeagueMutation = useMutation({
    mutationFn: (id: string) => leaguesService.deleteLeague(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leagues"] });
      toast({ title: "Liga removida com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao remover liga", variant: "destructive" });
    },
  });

  const leagues = useMemo(() => leaguesQuery.data ?? [], [leaguesQuery.data]);
  const myLeague = myLeagueQuery.data;
  const leaderboard = useMemo(() => leaderboardQuery.data ?? [], [leaderboardQuery.data]);
  const history = useMemo(() => historyQuery.data ?? [], [historyQuery.data]);
  const colocacao = colocacaoQuery.data;
  const isLoading = leaguesQuery.isLoading || myLeagueQuery.isLoading;
  const error = myLeagueQuery.error ?? leaguesQuery.error ?? null;

  const createLeague = createLeagueMutation.mutate;
  const updateLeague = updateLeagueMutation.mutate;
  const deleteLeague = deleteLeagueMutation.mutate;

  // A tela mostrava "Não foi possível carregar as ligas" sem saída: agora ela
  // recebe a função que recarrega todas as consultas do hook.
  const refetch = useCallback(() => {
    void leaguesQuery.refetch();
    void myLeagueQuery.refetch();
    void leaderboardQuery.refetch();
    void historyQuery.refetch();
    void colocacaoQuery.refetch();
  }, [leaguesQuery, myLeagueQuery, leaderboardQuery, historyQuery, colocacaoQuery]);

  return useMemo(() => ({
    leagues,
    myLeague,
    leaderboard,
    colocacao,
    history,
    isLoading,
    error,
    refetch,
    createLeague,
    updateLeague,
    deleteLeague,
    isCreating: createLeagueMutation.isPending,
    isUpdating: updateLeagueMutation.isPending,
    isDeleting: deleteLeagueMutation.isPending,
  }), [
    leagues,
    myLeague,
    leaderboard,
    colocacao,
    history,
    isLoading,
    error,
    refetch,
    createLeague,
    updateLeague,
    deleteLeague,
    createLeagueMutation.isPending,
    updateLeagueMutation.isPending,
    deleteLeagueMutation.isPending
  ]);
}
