import React, { createContext, useContext, useState, useCallback, memo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Bell, 
  Check, 
  CheckCheck, 
  Trash2, 
  Trophy, 
  Zap, 
  Target, 
  TrendingUp,
  AlertTriangle,
  Lightbulb,
  Sparkles,
  Brain,
  Flag,
  Megaphone,
  PartyPopper,
} from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetTitle, SheetDescription, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { 
  useNotifications, 
  useMarkAsRead, 
  useMarkAllAsRead, 
  useDeleteNotification,
  useClearAllNotifications,
  useExclusaoAdiadaDeNotificacoes,
} from "@/hooks/useNotifications";
import { cn } from "@/lib/utils";
import { textoDoSino } from "@/lib/notificacoesTexto";
import { useIsMobile } from "@/hooks/use-mobile";
import { resolveNotificationUrl } from "@/lib/notificationUrl";
import { showUndoToast } from "@/components/UndoToast";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Notification } from "@/services/notificationsService";

const notificationIcons: Record<string, React.ReactNode> = {
   achievement: <Trophy className="w-4 h-4 text-warning-strong drop-shadow-lg" />,
   level_up: <TrendingUp className="w-4 h-4 text-success drop-shadow-lg" />,
   xp: <Zap className="w-4 h-4 text-primary animate-pulse" />,
   quest: <Target className="w-4 h-4 text-sky-500" />,
   leaderboard: <TrendingUp className="w-4 h-4 text-indigo-500" />,
   competency_gap: <AlertTriangle className="w-4 h-4 text-destructive" />,
   development_tip: <Lightbulb className="w-4 h-4 text-warning-strong" />,
   competency_celebration: <Sparkles className="w-4 h-4 text-success animate-spin-slow" />,
   churn_risk: <Brain className="w-4 h-4 text-warning-strong" />,
   campaign_enrolled: <Megaphone className="w-4 h-4 text-primary" />,
   campaign_progress: <TrendingUp className="w-4 h-4 text-sky-500" />,
   campaign_milestone: <Sparkles className="w-4 h-4 text-warning-strong animate-pulse" />,
   campaign_completed: <PartyPopper className="w-4 h-4 text-success" />,
   campaign_closed: <Flag className="w-4 h-4 text-warning-strong" />,
   info: <Bell className="w-4 h-4 text-muted-foreground" />,
};

/** Etapa 175: o item da lista tambem e' usado pela pagina /notificacoes. */
export interface NotificationItemProps {
  notification: Notification;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
  onNavigate: (notification: Notification) => void;
}

export const NotificationItem = memo(({ notification, onMarkRead, onDelete, onNavigate }: NotificationItemProps) => {
  const icon = notificationIcons[notification.type] || notificationIcons.info;
  const timeAgo = formatDistanceToNow(new Date(notification.created_at), { 
    addSuffix: true, 
    locale: ptBR 
  });
  const data = (notification.data ?? {}) as Record<string, unknown>;
  const url = resolveNotificationUrl(notification.type, data);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
       className={cn(
         "p-4 border-b border-white/5 last:border-0 hover:bg-white/5 transition-all group relative overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
         url && "cursor-pointer",
         !notification.read && "bg-primary/5 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-1 before:bg-primary before:rounded-r-full"
       )}
      aria-label={`${notification.read ? "" : "Não lida: "}${notification.title}`}
      role={url ? "button" : undefined}
      tabIndex={url ? 0 : undefined}
      onClick={url ? () => onNavigate(notification) : undefined}
      onKeyDown={
        url
          ? (e) => {
              // O evento sobe dos botoes filhos (Excluir, marcar lida); sem esta
              // guarda, Enter no botao Excluir navegava em vez de excluir.
              if (e.target !== e.currentTarget) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigate(notification);
              }
            }
          : undefined
      }
    >
      <div className="flex items-start gap-3">
         <div className={cn(
           "w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-lg transition-transform group-hover:scale-110",
           notification.read ? "bg-muted/50 text-muted-foreground" : "bg-primary/10 ring-1 ring-primary/20"
         )}>
          {icon}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
             <h4 className={cn(
               "text-corpo truncate leading-snug",
               notification.read ? "font-medium text-foreground" : "font-semibold text-foreground"
             )}>
              {notification.title}
            </h4>
            {!notification.read && (
              <span className="shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-caption font-semibold uppercase tracking-wider text-primary">
                Nova
              </span>
            )}
          </div>
           {notification.message && (
             <p className="text-corpo line-clamp-2 mt-1 leading-relaxed text-muted-foreground">
               {notification.message}
             </p>
           )}
           <div className="flex items-center gap-2 mt-2">
             <div className="w-1 h-1 rounded-full bg-primary/30" />
             <p className="text-caption text-muted-foreground">
               {timeAgo}
             </p>
           </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 opacity-100 transition-opacity group-focus-within:opacity-100 md:opacity-0 md:group-hover:opacity-100">
          {!notification.read && (
            <Button
              variant="ghost"
              size="icon"
              className="md:h-8 md:w-8"
              onClick={(e) => {
                e.stopPropagation();
                onMarkRead(notification.id);
              }}
              aria-label="Marcar como lida"
            >
              <Check className="w-4 h-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="md:h-8 md:w-8 text-destructive hover:text-destructive"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(notification.id);
            }}
            aria-label="Excluir notificação"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </motion.div>
  );
});

NotificationItem.displayName = "NotificationItem";

/**
 * Contagem de nao lidas compartilhada (etapa 147): o gatilho fica dentro do
 * cabecalho mobile e precisa do numero e do texto acessivel sem uma segunda
 * assinatura realtime. Quem usa a contagem envolvido num <ContagemDeNaoLidas>.
 */
const ContagemDeNaoLidasCtx = createContext(0);

export function ContagemDeNaoLidas({ children }: { children: React.ReactNode }) {
  const { unreadCount } = useNotifications();
  return <ContagemDeNaoLidasCtx.Provider value={unreadCount}>{children}</ContagemDeNaoLidasCtx.Provider>;
}

/**
 * Bolinha do sino mobile: aparece so com nao lidas (antes era um ponto fixo) e
 * some quando a lista esta vazia.
 */
export function BolinhaDeNaoLidas({ className }: { className?: string }) {
  const naoLidas = useContext(ContagemDeNaoLidasCtx);
  if (naoLidas <= 0) return null;
  return (
    <span
      className={cn(
        "absolute -top-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-caption font-bold text-destructive-foreground",
        className,
      )}
      data-testid="sino-contagem"
      aria-hidden="true"
    >
      {naoLidas > 9 ? "9+" : naoLidas}
    </span>
  );
}

interface NotificationCenterProps {
  /**
   * Gatilho proprio (etapa 147): o cabecalho do celular usa o sino da barra,
   * com as mesmas classes e o mesmo texto acessivel do desktop. O conteudo
   * aberto continua sendo o mesmo popover.
   */
  trigger?: React.ReactNode;
}

export const NotificationCenter = ({ trigger }: NotificationCenterProps = {}) => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { notifications, unreadCount, isLoading, realtimeEnabled } = useNotifications();
  const markAsRead = useMarkAsRead();
  const markAllAsRead = useMarkAllAsRead();
  const deleteNotification = useDeleteNotification();
  const clearAll = useClearAllNotifications();
  const exclusaoAdiada = useExclusaoAdiadaDeNotificacoes();

  const handleMarkRead = useCallback((id: string) => {
    markAsRead.mutate(id);
  }, [markAsRead]);

  const handleDelete = useCallback((id: string) => {
    deleteNotification.mutate(id);
  }, [deleteNotification]);

  const handleMarkAllRead = useCallback(() => {
    markAllAsRead.mutate();
  }, [markAllAsRead]);

  // Etapa 114: as pequenas somem na hora com Desfazer (o banco so e tocado
  // quando o aviso expira); as grandes continuam pedindo confirmacao.
  const handleClearAll = useCallback(() => {
    if (notifications.length > 5) {
      clearAll.mutate();
      return;
    }
    const todas = notifications;
    exclusaoAdiada.agendar(todas[0].user_id, todas, () => clearAll.mutateAsync());
    showUndoToast({
      message: `${todas.length} ${todas.length === 1 ? "notificação removida" : "notificações removidas"}`,
      onUndo: () => exclusaoAdiada.desfazer(),
      undoneMessage: "Notificações de volta",
    });
  }, [notifications, clearAll, exclusaoAdiada]);

  const handleNavigate = useCallback(
    (notification: Notification) => {
      const data = (notification.data ?? {}) as Record<string, unknown>;
      const url = resolveNotificationUrl(notification.type, data);
      if (!url) return;
      setOpen(false);
      // resolveNotificationUrl so' devolve caminho interno (URL absoluta do
      // proprio app ja volta convertida), entao nao existe mais o ramo que
      // abria qualquer http(s) de `data.url` em aba nova.
      //
      // `backTo` guarda a tela de onde o sino foi aberto: o Voltar da pagina
      // de destino (e o BackLink) devolve a pessoa ali, com a busca e a aba
      // que ela estava usando, em vez de mandar para o Dashboard.
      const origem = `${location.pathname}${location.search}`;
      const mesmaTela = url.split("?")[0] === location.pathname;
      navigate(url, mesmaTela ? { replace: true, state: { backTo: origem } } : { state: { backTo: origem } });
      // So' depois de navegar: antes, uma notificacao de tela inexistente saia
      // como lida sem a pessoa ter visto nada.
      if (!notification.read) markAsRead.mutate(notification.id);
    },
    [markAsRead, navigate, location.pathname, location.search],
  );

  // Etapa 175: no celular o sino abre uma folha inferior (Sheet) com a lista,
  // as abas Todas/Não lidas e o link para /notificacoes; no desktop continua o
  // popover compacto com "Ver todas".
  const celular = useIsMobile();

  const gatilho = trigger ? (
    // O texto acessivel vai no proprio element0 do gatilho: o Radix junta
    // as props (aria-haspopup, data-state) num clone direto.
    React.cloneElement(
      trigger as React.ReactElement<{
        "aria-label"?: string;
        "data-notifications-trigger"?: string;
      }>,
      {
      "aria-label": textoDoSino(unreadCount),
      // O CommandPalette abre o sino clicando neste seletor.
      "data-notifications-trigger": "",
    })
  ) : (
    <Button
      variant="ghost"
      size="icon"
      className="relative"
      aria-label={textoDoSino(unreadCount)}
      data-notifications-trigger=""
    >
      <Bell className="w-5 h-5" />
      <AnimatePresence>
        {unreadCount > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-destructive text-destructive-foreground text-caption font-bold flex items-center justify-center"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </motion.span>
        )}
      </AnimatePresence>
      {realtimeEnabled && (
        <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-success animate-pulse" />
      )}
    </Button>
  );

  const lista = (maxAltura: string) => (
    <ScrollArea className={maxAltura}>
      {isLoading ? (
        <div className="p-3 text-sm text-muted-foreground">Carregando…</div>
      ) : notifications.length === 0 ? (
        <p className="p-4 text-center text-sm text-muted-foreground">Nada por aqui. Você está em dia.</p>
      ) : (
        <div>
          {notifications.slice(0, 20).map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onMarkRead={handleMarkRead}
              onDelete={handleDelete}
              onNavigate={handleNavigate}
            />
          ))}
        </div>
      )}
    </ScrollArea>
  );

  // O SheetContent põe o botão de fechar em absolute right-4 top-4. Sem esta
  // folga o "Ler todas" fica embaixo dele e os dois se sobrepõem no celular.
  const barra = (
    <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2 pr-11 md:pr-3">
      <div className="flex items-center gap-2">
        <Bell className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">Notificações</h3>
        {unreadCount > 0 && (
          <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-caption font-bold text-primary">
            {unreadCount} novas
          </span>
        )}
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs"
          onClick={handleMarkAllRead}
          disabled={unreadCount === 0}
        >
          <CheckCheck className="mr-1 h-3 w-3" />
          Ler todas
        </Button>
      </div>
    </div>
  );

  const rodape = notifications.length > 0 ? (
    <div className="flex items-center justify-between gap-2 border-t border-border p-2">
      <Button
        variant="ghost"
        size="sm"
        className="h-8 text-xs"
        onClick={() => {
          setOpen(false);
          navigate("/notificacoes", { state: { backTo: `${location.pathname}${location.search}` } });
        }}
      >
        Ver todas
      </Button>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8 text-xs text-destructive hover:text-destructive">
            <Trash2 className="mr-1 h-3 w-3" />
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
            <AlertDialogAction onClick={handleClearAll}>Apagar todas</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  ) : null;

  if (celular) {
    return (
      <>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>{gatilho}</SheetTrigger>
          <SheetContent side="bottom" className="p-0" aria-label="Notificações">
            <SheetTitle className="sr-only">Notificações</SheetTitle>
            <SheetDescription className="sr-only">
              Avisos recentes. Use as abas para ver apenas as não lidas.
            </SheetDescription>
            {barra}
            {lista("max-h-[60dvh]")}
            {rodape}
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{gatilho}</PopoverTrigger>

       <PopoverContent 
         className="w-96 p-0 bg-card/60 backdrop-blur-2xl border-white/10 shadow-lg rounded-3xl overflow-hidden" data-clip="anel" 
         align="end"
         sideOffset={12}
         collisionPadding={12}
         // Celular: o painel nunca passa da largura da tela (320px incluso).
         style={{ maxWidth: "calc(100vw - 24px)" }}
         aria-label="Notificações"
       >
        {/* Header */}
        <div className="p-3 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-sm">Notificações</h3>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-primary/10 text-primary text-caption font-bold">
                {unreadCount} novas
              </span>
            )}
          </div>
          {notifications.length > 0 && (
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={handleMarkAllRead}
                disabled={unreadCount === 0}
              >
                <CheckCheck className="w-3 h-3 mr-1" />
                Ler todas
              </Button>
            </div>
          )}
        </div>

        {/* Notifications List */}
        <ScrollArea className="max-h-80">
          {isLoading ? (
            <div className="space-y-1">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="p-3 flex items-start gap-3">
                  <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-2 w-16" />
                  </div>
                </div>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="Nada por aqui"
              description="Você está em dia. Avisos novos aparecem neste painel."
              compact
            />
          ) : (
            <AnimatePresence mode="popLayout">
              {notifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onMarkRead={handleMarkRead}
                  onDelete={handleDelete}
                  onNavigate={handleNavigate}
                />
              ))}
            </AnimatePresence>
          )}
        </ScrollArea>

        {/* Footer */}
        {rodape}
      </PopoverContent>
    </Popover>
  );
};
