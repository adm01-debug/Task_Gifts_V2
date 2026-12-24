import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, Trash2 } from "lucide-react";
import { PageShell } from "@/components/navigation";
import { PageContainer } from "@/components/navigation/PageContainer";
import { PageWrapper } from "@/components/PageWrapper";
import { SEOHead } from "@/components/SEOHead";
import { useSEO } from "@/hooks/useSEO";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  useNotifications,
  useMarkAsRead,
  useDeleteNotification,
  useClearAllNotifications,
} from "@/hooks/useNotifications";
import { ListaDeNotificacoes } from "@/components/notifications/ListaDeNotificacoes";
import { AvisoNoGrupoCard } from "@/components/notifications/AvisoNoGrupoCard";
import { resolveNotificationUrl } from "@/lib/notificationUrl";
import type { Notification } from "@/services/notificationsService";

/**
 * Etapa 175: pagina de notificacoes com abas e agrupamento por idade. Existe
 * para o celular (o sino abre a folha inferior com link "Ver todas"), para o
 * link compartilhavel e para o Voltar do aparelho funcionar.
 */
const Notifications = () => {
  const seo = useSEO();
  const navigate = useNavigate();
  const location = useLocation();
  const { notifications } = useNotifications();
  const markAsRead = useMarkAsRead();
  const deleteNotification = useDeleteNotification();
  const clearAll = useClearAllNotifications();

  const handleNavigate = useCallback(
    (notification: Notification) => {
      const data = (notification.data ?? {}) as Record<string, unknown>;
      const url = resolveNotificationUrl(notification.type, data);
      if (!url) return;
      // O Voltar da pagina de destino devolve a pessoa a esta lista.
      const origem = `${location.pathname}${location.search}`;
      navigate(url, { state: { backTo: origem } });
      if (!notification.read) markAsRead.mutate(notification.id);
    },
    [location.pathname, location.search, markAsRead, navigate],
  );

  return (
    <PageWrapper pageName="Notificações">
      <SEOHead {...seo} />
      <PageShell
        title="Notificações"
        subtitle="Avisos de reconhecimento, missões e resgates"
        icon={<Bell className="h-6 w-6" />}
      >
        <PageContainer largura="leitura" className="space-y-3">
          <div className="rounded-2xl border border-border bg-card">
          <ListaDeNotificacoes
            onMarkRead={(id) => markAsRead.mutate(id)}
            onDelete={(id) => deleteNotification.mutate(id)}
            onNavigate={handleNavigate}
          />
          </div>
          {notifications.length > 0 && (
            <div className="flex justify-end">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground">
                    <Trash2 className="h-4 w-4" />
                    Limpar todas
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Apagar {notifications.length} {notifications.length === 1 ? "notificação" : "notificações"}?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      Isso remove todas as suas notificações, inclusive as não lidas. Não dá para desfazer.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={() => clearAll.mutate()}>Apagar todas</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
          <AvisoNoGrupoCard />
        </PageContainer>
      </PageShell>
    </PageWrapper>
  );
};

export default Notifications;
