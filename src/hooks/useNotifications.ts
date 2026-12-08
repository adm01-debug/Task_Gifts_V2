import { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { showErrorToast } from "@/lib/errorMessages";
import { resolveNotificationUrl } from "@/lib/notificationUrl";
import { notificationsService, type Notification } from "@/services/notificationsService";
import { useAuth } from "./useAuth";
import { toast } from "@/components/ui/sonner";

/** Etapa 170: avisos do mesmo tipo dentro desta janela viram um so toast. */
export const JANELA_AGRUPAMENTO_MS = 10_000;

const ROTULO_GRUPO: Record<string, (n: number) => string> = {
  kudos: (n) => (n === 1 ? "1 novo kudos" : `${n} novos kudos`),
  achievement: (n) => (n === 1 ? "1 nova conquista" : `${n} novas conquistas`),
  quest: (n) => (n === 1 ? "1 nova missão" : `${n} novas missões`),
  level_up: (n) => (n === 1 ? "1 novo nível" : `${n} novos níveis`),
};

function rotuloAgrupado(tipo: string, total: number) {
  return ROTULO_GRUPO[tipo]?.(total) ?? `${total} novas notificações`;
}

export const notificationKeys = {
  all: ["notifications"] as const,
  list: (userId: string) => [...notificationKeys.all, "list", userId] as const,
  unread: (userId: string) => [...notificationKeys.all, "unread", userId] as const,
  count: (userId: string) => [...notificationKeys.all, "count", userId] as const,
};

export function useNotifications(limit = 50) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [realtimeEnabled, setRealtimeEnabled] = useState(false);
  // Etapa 170: rajada do mesmo tipo (5 kudos em 8s) vira um unico aviso.
  const rajada = useRef<{ tipo: string; total: number; iniciaEm: number } | null>(null);

  /**
   * Etapa 170 — aviso com acao "Ver", agrupado por tipo e silencioso quando a
   * aba esta oculta (o contador do sino continua subindo).
   */
  const mostrarAviso = useCallback(
    (nova: Notification) => {
      if (typeof document !== "undefined" && document.hidden) return;

      const agora = Date.now();
      const anterior = rajada.current;
      const tipo = nova.type ?? "geral";
      const total =
        anterior && anterior.tipo === tipo && agora - anterior.iniciaEm < JANELA_AGRUPAMENTO_MS
          ? anterior.total + 1
          : 1;
      rajada.current = { tipo, total, iniciaEm: anterior?.iniciaEm ?? agora };

      const url = resolveNotificationUrl(tipo, nova.data as Record<string, unknown> | null);

      toast({
        title: total > 1 ? rotuloAgrupado(tipo, total) : nova.title,
        description: total > 1 ? "Abra o sino para ver todas." : (nova.message ?? undefined),
        action: url
          ? {
              label: "Ver",
              onClick: () => {
                if (!nova.read) notificationsService.markAsRead(nova.id).catch(() => {});
                navigate(url);
              },
            }
          : undefined,
      });
    },
    [navigate],
  );

  // Fetch notifications
  const { data: notifications = [], isLoading, error } = useQuery({
    queryKey: notificationKeys.list(user?.id ?? ""),
    queryFn: () => notificationsService.getAll(user!.id, limit),
    enabled: !!user?.id,
  });

  // Fetch unread count
  const { data: unreadCount = 0 } = useQuery({
    queryKey: notificationKeys.count(user?.id ?? ""),
    queryFn: () => notificationsService.getUnreadCount(user!.id),
    enabled: !!user?.id,
  });

  // Etapa 171: guardamos o canal para reassinar quando o WebSocket voltar.
  const canalRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const userIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    userIdRef.current = user?.id;
  }, [user?.id]);

  /** Cria (ou recria) a inscricao de Realtime. Etapa 171: retomada do celular. */
  const assinarCanal = useCallback(
    () => {
      const userId = userIdRef.current;
      if (!userId) return;
      canalRef.current?.unsubscribe();
      const channel = supabase
      .channel("notifications-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const newNotification = payload.new as Notification;

          // Anexo A29: so empilha se a lista ja foi carregada. Semear uma lista
          // de um item fazia o sino mostrar "1 de 30" e, depois, pular quando a
          // busca inicial chegava. Sem cache, o fetch inicial traz esta mensagem.
          queryClient.setQueryData<Notification[]>(
            notificationKeys.list(userId),
            (old) => (old ? [newNotification, ...old] : old)
          );

          // Update unread count
          queryClient.setQueryData<number>(
            notificationKeys.count(userId),
            (old = 0) => old + 1
          );

          mostrarAviso(newNotification);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const updatedNotification = payload.new as Notification;

          // Update cache
          queryClient.setQueryData<Notification[]>(
            notificationKeys.list(userId),
            (old = []) =>
              old.map((n) =>
                n.id === updatedNotification.id ? updatedNotification : n
              )
          );

          // Recalculate unread count
          queryClient.invalidateQueries({
            queryKey: notificationKeys.count(userId),
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const deletedId = (payload.old as { id: string }).id;

          // Update cache
          queryClient.setQueryData<Notification[]>(
            notificationKeys.list(userId),
            (old = []) => old.filter((n) => n.id !== deletedId)
          );

          // Recalculate unread count
          queryClient.invalidateQueries({
            queryKey: notificationKeys.count(userId),
          });
        }
      )
      .subscribe((status) => {
        setRealtimeEnabled(status === "SUBSCRIBED");
      });

      canalRef.current = channel;
    },
    [queryClient, mostrarAviso],
  );

  useEffect(() => {
    if (!user?.id) return;
    assinarCanal();
    return () => {
      const canal = canalRef.current;
      canalRef.current = null;
      if (canal) supabase.removeChannel(canal);
    };
  }, [user?.id, assinarCanal]);

  // Etapa 171: celular bloqueado / PWA em segundo plano derruba o WebSocket.
  // Ao voltar a ficar visivel, se o canal nao estiver inscrito, reassina.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const aoVoltar = () => {
      if (document.hidden || realtimeEnabled || !userIdRef.current) return;
      assinarCanal();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [assinarCanal, realtimeEnabled]);

  return {
    notifications,
    unreadCount,
    isLoading,
    error,
    realtimeEnabled,
  };
}

export function useMarkAsRead() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) =>
      notificationsService.markAsRead(notificationId),
    onSuccess: () => {
      if (user?.id) {
        queryClient.invalidateQueries({
          queryKey: notificationKeys.list(user.id),
        });
        queryClient.invalidateQueries({
          queryKey: notificationKeys.count(user.id),
        });
      }
    },
  });
}

export function useMarkAllAsRead() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => {
      if (!user?.id) throw new Error("Sessão expirada. Entre novamente para continuar.");
      return notificationsService.markAllAsRead(user.id);
    },
    onError: (erro) => showErrorToast(erro, "marcar tudo como lido"),
    onSuccess: () => {
      if (user?.id) {
        queryClient.invalidateQueries({
          queryKey: notificationKeys.list(user.id),
        });
        queryClient.setQueryData(notificationKeys.count(user.id), 0);
      }
    },
  });
}

export function useDeleteNotification() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) =>
      notificationsService.delete(notificationId),
    onError: (erro) => showErrorToast(erro, "excluir notificação"),
    onSuccess: () => {
      if (user?.id) {
        queryClient.invalidateQueries({
          queryKey: notificationKeys.list(user.id),
        });
        queryClient.invalidateQueries({
          queryKey: notificationKeys.count(user.id),
        });
      }
    },
  });
}

/** Tempo do aviso de desfazer, em ms: tempo de ler e tocar (WCAG 2.2.1). */
export const TEMPO_DESFAZER_MS = 8000;

export function useClearAllNotifications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => {
      if (!user?.id) throw new Error("Sessão expirada. Entre novamente para continuar.");
      return notificationsService.deleteAll(user.id);
    },
    onError: (erro) => showErrorToast(erro, "limpar notificações"),
    onSuccess: () => {
      if (user?.id) {
        queryClient.setQueryData(notificationKeys.list(user.id), []);
        queryClient.setQueryData(notificationKeys.count(user.id), 0);
      }
    },
  });
}

/**
 * Exclusão adiada de "Limpar todas": a lista some na hora e o banco só é
 * tocado quando o aviso expira. Para isso a lista é esvaziada aqui (não por
 * mutação), e o desfazer devolve o que estava na tela.
 */
export function useExclusaoAdiadaDeNotificacoes() {
  const queryClient = useQueryClient();
  const pendente = useRef<null | {
    userId: string;
    rows: Notification[];
    timer: ReturnType<typeof setTimeout>;
  }>(null);

  const cancelar = useCallback(() => {
    if (pendente.current) clearTimeout(pendente.current.timer);
    pendente.current = null;
  }, []);

  useEffect(() => cancelar, [cancelar]);

  const agendar = useCallback(
    (
      userId: string,
      rows: Notification[],
      executar: () => Promise<unknown>,
      aoFalhar?: (erro: unknown) => void
    ) => {
      cancelar();
      queryClient.setQueryData<Notification[]>(notificationKeys.list(userId), []);
      queryClient.setQueryData<number>(notificationKeys.count(userId), 0);
      const timer = setTimeout(() => {
        pendente.current = null;
        executar()
          .then(() => queryClient.invalidateQueries({ queryKey: notificationKeys.all }))
          .catch((erro) => {
            aoFalhar?.(erro);
            queryClient.invalidateQueries({ queryKey: notificationKeys.all });
          });
      }, TEMPO_DESFAZER_MS);
      pendente.current = { userId, rows, timer };
    },
    [cancelar, queryClient]
  );

  const desfazer = useCallback(() => {
    const atual = pendente.current;
    if (!atual) return;
    cancelar();
    queryClient.setQueryData<Notification[]>(notificationKeys.list(atual.userId), atual.rows);
    queryClient.setQueryData<number>(
      notificationKeys.count(atual.userId),
      atual.rows.filter((row) => !row.read).length
    );
  }, [cancelar, queryClient]);

  return { agendar, desfazer, cancelar };
}
