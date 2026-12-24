import { useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { CheckCheck, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NotificationItem } from "@/components/NotificationCenter";
import { useNotifications, useMarkAllAsRead } from "@/hooks/useNotifications";
import { agruparNotificacoes, type ItemDeNotificacao } from "./agruparNotificacoes";
import type { Notification } from "@/services/notificationsService";

export type FiltroDeNotificacoes = "todas" | "nao-lidas";

/**
 * Etapa 175: lista completa de notificacoes com abas Todas/Nao lidas e
 * cabecalhos por idade. Usada pela pagina /notificacoes (e pelo painel no
 * celular), que precisam do mesmo agrupamento do popover.
 */
export function ListaDeNotificacoes({
  onMarkRead,
  onDelete,
  onNavigate,
  filtroInicial = "todas",
}: {
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
  onNavigate: (notification: Notification) => void;
  filtroInicial?: FiltroDeNotificacoes;
}) {
  const { notifications, unreadCount } = useNotifications();
  const marcarTodasComoLidas = useMarkAllAsRead();
  const [filtro, setFiltro] = useState<FiltroDeNotificacoes>(filtroInicial);

  const visiveis = useMemo(
    () => (filtro === "nao-lidas" ? notifications.filter((n) => !n.read) : notifications),
    [notifications, filtro],
  );
  const grupos = useMemo(() => agruparNotificacoes(visiveis), [visiveis]);

  const abas: { valor: FiltroDeNotificacoes; rotulo: string }[] = [
    { valor: "todas", rotulo: `Todas (${notifications.length})` },
    { valor: "nao-lidas", rotulo: `Não lidas (${unreadCount})` },
  ];

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <div role="tablist" aria-label="Filtrar notificações" className="flex gap-1">
          {abas.map((aba) => (
            <Button
              key={aba.valor}
              role="tab"
              size="sm"
              variant={filtro === aba.valor ? "secondary" : "ghost"}
              aria-selected={filtro === aba.valor}
              className="h-7 text-xs"
              onClick={() => setFiltro(aba.valor)}
            >
              {aba.rotulo}
            </Button>
          ))}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs"
          onClick={() => marcarTodasComoLidas.mutate()}
          disabled={unreadCount === 0}
        >
          <CheckCheck className="mr-1 h-3 w-3" />
          Ler todas
        </Button>
      </div>

      {visiveis.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filtro === "nao-lidas" ? "Nenhuma não lida" : "Nada por aqui"}
          description="Você está em dia. Avisos novos aparecem aqui."
          compact
        />
      ) : (
        <div className="divide-y divide-border/40">
          {grupos.map((grupo) => (
            <section key={grupo.balde} aria-label={grupo.rotulo}>
              <h3 className="sticky top-0 z-10 bg-card/95 px-3 py-1.5 text-caption font-semibold uppercase tracking-widest text-muted-foreground backdrop-blur">
                {grupo.rotulo}
              </h3>
              <AnimatePresence mode="popLayout">
                {grupo.itens.map((item) => (
                  <LinhaDoGrupo
                    key={item.principal.id}
                    item={item}
                    onMarkRead={onMarkRead}
                    onDelete={onDelete}
                    onNavigate={onNavigate}
                  />
                ))}
              </AnimatePresence>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/** Os itens colapsados marcam-se como lidos juntos ao abrir o principal. */
function LinhaDoGrupo({
  item,
  onMarkRead,
  onDelete,
  onNavigate,
}: {
  item: ItemDeNotificacao<Notification>;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
  onNavigate: (notification: Notification) => void;
}) {
  return (
    <div>
      <NotificationItem
        notification={item.principal}
        onMarkRead={onMarkRead}
        onDelete={onDelete}
        onNavigate={onNavigate}
      />
      {item.excedentes > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="mx-4 mb-2 h-6 px-2 text-caption text-muted-foreground"
          onClick={() => item.itens.forEach((n) => onMarkRead(n.id))}
        >
          +{item.excedentes} semelhantes — marcar todas como lidas
        </Button>
      )}
    </div>
  );
}
