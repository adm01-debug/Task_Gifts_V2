import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/hooks/useAuth";
import { notificationKeys } from "@/hooks/useNotifications";
import { notificationsService } from "@/services/notificationsService";

/** Teto do selo do app: acima disso o numero deixa de caber no icone. */
export const LIMITE_DO_BADGE = 99;

/**
 * Anexo A16: mantem o selo do aplicativo (navigator.setAppBadge) igual ao
 * contador de notificacoes nao lidas. Sem isso o usuario so descobre novidade
 * abrindo o app; com o app instalado na bandeja/barra, o numero aparece mesmo
 * com a janela fechada. Reaproveita a mesma chave de cache do contador ja
 * usado no NotificationCenter, entao marcar como lida atualiza os dois.
 */
export function useBadgeNaoLidas() {
  const { user } = useAuth();
  const { data, isFetched } = useQuery({
    queryKey: notificationKeys.count(user?.id ?? ""),
    queryFn: () => notificationsService.getUnreadCount(user!.id),
    enabled: Boolean(user?.id),
  });

  const total = Math.max(0, Number(data) || 0);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    if (!user) {
      void navigator.clearAppBadge?.();
      return;
    }
    // Enquanto o contador nao chegou, nao mexe no selo: limpar e repintar a
    // cada abertura do app faria o numero piscar.
    if (!isFetched) return;
    if (total > 0) {
      void navigator.setAppBadge?.(Math.min(total, LIMITE_DO_BADGE));
    } else {
      void navigator.clearAppBadge?.();
    }
  }, [user, isFetched, total]);

  return total;
}
