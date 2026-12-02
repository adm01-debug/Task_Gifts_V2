import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { kudosService, type KudosInsert, type KudosWithDetails } from "@/services/kudosService";
import { useAuth } from "./useAuth";
import { useToast } from "./use-toast";

export const kudosKeys = {
  all: ["kudos"] as const,
  badges: () => [...kudosKeys.all, "badges"] as const,
  recent: (limit: number) => [...kudosKeys.all, "recent", limit] as const,
  received: (userId: string) => [...kudosKeys.all, "received", userId] as const,
  given: (userId: string) => [...kudosKeys.all, "given", userId] as const,
  count: (userId: string) => [...kudosKeys.all, "count", userId] as const,
};

export function useKudosBadges() {
  return useQuery({
    queryKey: kudosKeys.badges(),
    queryFn: () => kudosService.getBadges(),
    staleTime: 300000, // 5 minutes - badges don't change often
  });
}

/**
 * Uma assinatura de kudos por usuário, compartilhada entre as montagens do
 * hook. Guarda os callbacks de cada montagem e derruba o canal quando a última
 * sai. Sem isso, cada componente que usa useRecentKudos abria o próprio canal
 * e o mesmo INSERT chegava N vezes (N toasts).
 */
type OuvinteKudos = { invalidar: () => void; avisar: () => void };
const assinantesKudos = new Map<string, { canal: ReturnType<typeof supabase.channel>; ouvintes: Set<OuvinteKudos> }>();

function assinaturaDeKudos(userId: string, invalidar: () => void, avisar: () => void): () => void {
  const ouvinte: OuvinteKudos = { invalidar, avisar };
  let registro = assinantesKudos.get(userId);

  if (!registro) {
    const ouvintes = new Set<OuvinteKudos>();
    const canal = supabase
      .channel(`kudos:${userId}`)
      // Sem filtro: o feed precisa saber de qualquer kudos novo para atualizar.
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "kudos" }, () => {
        ouvintes.forEach((o) => o.invalidar());
      })
      // Com filtro: só o kudos destinado a este usuário dispara o aviso.
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "kudos", filter: `to_user_id=eq.${userId}` },
        () => {
          const [primeiro] = [...ouvintes];
          primeiro?.avisar();
        },
      )
      .subscribe();
    registro = { canal, ouvintes };
    assinantesKudos.set(userId, registro);
  }

  registro.ouvintes.add(ouvinte);

  return () => {
    const atual = assinantesKudos.get(userId);
    if (!atual) return;
    atual.ouvintes.delete(ouvinte);
    if (atual.ouvintes.size === 0) {
      supabase.removeChannel(atual.canal);
      assinantesKudos.delete(userId);
    }
  };
}

export function useRecentKudos(limit = 20) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Real-time subscription for new kudos
  useEffect(() => {
    if (!user?.id) return;

    // O canal é compartilhado por referência: useRecentKudos é montado em mais
    // de um componente (feed e ranking) e, com uma assinatura por montagem, o
    // mesmo kudos gerava dois toasts "você recebeu um reconhecimento".
    const assinar = assinaturaDeKudos(user.id, () => {
      queryClient.invalidateQueries({ queryKey: kudosKeys.all });
    }, () => {
      toast({
        title: "🎉 Você recebeu um reconhecimento!",
        description: "Alguém te reconheceu pelo seu trabalho!",
      });
    });

    return assinar;
  }, [user?.id, queryClient, toast]);

  return useQuery({
    queryKey: kudosKeys.recent(limit),
    queryFn: () => kudosService.getRecentKudos(limit),
  });
}

export function useKudosReceived(userId: string) {
  return useQuery({
    queryKey: kudosKeys.received(userId),
    queryFn: () => kudosService.getKudosReceived(userId),
    enabled: !!userId,
  });
}

export function useKudosGiven(userId: string) {
  return useQuery({
    queryKey: kudosKeys.given(userId),
    queryFn: () => kudosService.getKudosGiven(userId),
    enabled: !!userId,
  });
}

export function useKudosCount(userId: string) {
  return useQuery({
    queryKey: kudosKeys.count(userId),
    queryFn: () => kudosService.getKudosCount(userId),
    enabled: !!userId,
  });
}

export function useGiveKudos() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (kudos: KudosInsert) => kudosService.giveKudos(kudos),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: kudosKeys.all });
      queryClient.invalidateQueries({ queryKey: ['combo'] });
      
      const comboText = result.comboResult && result.comboResult.bonusXp > 0 
        ? ` (+${result.comboResult.bonusXp} bônus combo!)`
        : '';
      
      toast({
        title: "Reconhecimento enviado! 🎉",
        description: `Seu colega receberá ${result.comboResult?.finalXp || 25} XP${comboText}`,
      });
    },
    onError: () => {
      toast({
        title: "Erro ao enviar reconhecimento",
        description: "Tente novamente mais tarde.",
        variant: "destructive",
      });
    },
  });
}

export function useDeleteKudos() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => kudosService.deleteKudos(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: kudosKeys.all });
    },
  });
}

/** Exposto só para teste: a assinatura compartilhada não tem outro acesso. */
export const __testing = { assinaturaDeKudos };
