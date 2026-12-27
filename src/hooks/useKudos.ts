import { useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { subMonths } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { tratarStatusRealtime } from "@/lib/realtimeStatus";
import { kudosService, type KudosInsert } from "@/services/kudosService";
import { useAuth } from "./useAuth";
import { toast } from "@/components/ui/sonner";
import { getErrorMessage } from "@/lib/errorMessages";

export const kudosKeys = {
  all: ["kudos"] as const,
  badges: () => [...kudosKeys.all, "badges"] as const,
  recent: (limit: number) => [...kudosKeys.all, "recent", limit] as const,
  ultimoMes: () => [...kudosKeys.all, "ultimo-mes"] as const,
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
const assinantesKudos = new Map<
  string,
  { canal: ReturnType<typeof supabase.channel>; ouvintes: Set<OuvinteKudos>; estado: { descartado: boolean } }
>();

function assinaturaDeKudos(userId: string, invalidar: () => void, avisar: () => void): () => void {
  const ouvinte: OuvinteKudos = { invalidar, avisar };
  let registro = assinantesKudos.get(userId);

  if (!registro) {
    const ouvintes = new Set<OuvinteKudos>();
    const estado = { descartado: false };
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
      // Canal é compartilhado entre montagens: ao reconectar, todos os
      // ouvintes revalidam (etapa 37).
      .subscribe(tratarStatusRealtime("kudos", () => ouvintes.forEach((o) => o.invalidar()), () => !estado.descartado));
    registro = { canal, ouvintes, estado };
    assinantesKudos.set(userId, registro);
  }

  registro.ouvintes.add(ouvinte);

  return () => {
    const atual = assinantesKudos.get(userId);
    if (!atual) return;
    atual.ouvintes.delete(ouvinte);
    if (atual.ouvintes.size === 0) {
      atual.estado.descartado = true;
      supabase.removeChannel(atual.canal);
      assinantesKudos.delete(userId);
    }
  };
}

/** Mantém as consultas de kudos atualizadas pelo canal compartilhado. */
function useKudosAoVivo() {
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
  }, [user?.id, queryClient]);
}

export function useRecentKudos(limit = 20) {
  useKudosAoVivo();

  return useQuery({
    queryKey: kudosKeys.recent(limit),
    queryFn: () => kudosService.getRecentKudos(limit),
  });
}

/** Kudos do último mês, completos, para o ranking. */
export function useKudosDoUltimoMes() {
  useKudosAoVivo();

  return useQuery({
    queryKey: kudosKeys.ultimoMes(),
    queryFn: () => kudosService.getKudosDesde(subMonths(new Date(), 1).toISOString()),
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

export function useGiveKudos(opcoes?: { onReenviar?: () => void }) {
  const queryClient = useQueryClient();
  const reenviar = useRef(opcoes?.onReenviar);
  useEffect(() => {
    reenviar.current = opcoes?.onReenviar;
  });

  return useMutation({
    // Etapa 126: offline o envio falha na hora; o padrão do Query pausaria a
    // mutation e a reenviaria sozinha na reconexão.
    networkMode: "always",
    mutationFn: (kudos: KudosInsert & { toName?: string }) => kudosService.giveKudos(kudos),
    onSuccess: (result, variaveis) => {
      queryClient.invalidateQueries({ queryKey: kudosKeys.all });
      queryClient.invalidateQueries({ queryKey: ['combo'] });

      const refresh = (mensagem: string, tom?: "error") => {
        queryClient.invalidateQueries({ queryKey: kudosKeys.all });
        if (tom === "error") toast.error(mensagem);
        else toast.success(mensagem);
      };
      // Etapa 118: nomeia o colega, usa o XP que a API devolveu e oferece desfazer.
      const nome = variaveis.toName || "seu colega";
      const xp = result.xpCreditado;
      const descricao = result.xpRepetido
        ? "O XP deste badge já foi creditado nesta semana."
        : xp > 0
          ? `${nome} recebe +${xp} XP.`
          : "Reconhecimento registrado.";
      toast.success(`Kudos enviado para ${nome}.`, {
        description: `${descricao} Visível no feed do time.`,
        duration: 8000,
        action: result.kudos?.id
          ? {
              label: "Desfazer",
              onClick: () => {
                const desfazer = kudosService.deleteKudos(result.kudos.id).then(
                  () => refresh("Envio desfeito."),
                  () => refresh("Não foi possível desfazer — o colega já pode ter lido.", "error"),
                );
                toast.promise(desfazer, {
                  loading: "Desfazendo o envio...",
                  success: "Envio desfeito.",
                  error: "Não foi possível desfazer — o colega já pode ter lido.",
                });
              },
            }
          : undefined,
      });
    },
    onError: (error) => {
      const mensagem = error instanceof Error ? error.message : "";
      const limite = /limite|limit|di[aá]rio|por dia|semana/i.test(mensagem);
      toast.error("Não enviamos seu reconhecimento.", {
        description: limite
          ? "Você já usou o limite de hoje. O texto digitado foi mantido."
          : `${mensagem ? getErrorMessage(error) : "A conexão falhou."} Seu texto foi mantido.`,
        action: reenviar.current ? { label: "Tentar de novo", onClick: () => reenviar.current?.() } : undefined,
        // Etapa 123: erro acionável não pode sumir sozinho; só sai quando a pessoa dispensa.
        duration: Infinity,
        closeButton: true,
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
