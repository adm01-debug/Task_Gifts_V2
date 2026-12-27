import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { History, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { actionLabels } from "@/components/audit/AuditFilters";
import { useAuditLogsByEntity } from "@/hooks/useAudit";
import { EmptyState } from "@/components/ui/empty-state";

/** Registro de uma entidade clicada na tabela de auditoria. */
export interface EntidadeDaAuditoria {
  entityType: string;
  entityId: string;
}

/**
 * Todos os eventos de auditoria de uma mesma entidade. O `entity_id` da tabela
 * mostra so um codigo; aqui aparece o historico completo por tras dele (ex.: a
 * quest criada e todas as conclusoes daquela quest, o kudos enviado e recebido).
 */
export function AuditEntityHistoryDialog({
  alvo,
  onOpenChange,
  getUserName,
}: {
  alvo: EntidadeDaAuditoria;
  onOpenChange: (aberto: boolean) => void;
  getUserName: (userId: string) => string;
}) {
  const { data: eventos = [], isLoading, isError, refetch } = useAuditLogsByEntity(alvo.entityType, alvo.entityId);

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            Histórico da entidade
          </DialogTitle>
          <DialogDescription>
            Todos os eventos de auditoria registrados para <span className="font-mono">{alvo.entityType}</span>{" "}
            <span className="font-mono">{alvo.entityId}</span>.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-6 w-24 rounded-full" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <TriangleAlert className="h-8 w-8 text-destructive" />
            <p className="text-sm text-muted-foreground">Não foi possível carregar o histórico desta entidade.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>Tentar novamente</Button>
          </div>
        ) : eventos.length === 0 ? (
          <EmptyState
            compact
            title="Nenhum outro evento registrado para esta entidade"
            description="Novas alterações feitas nela passam a aparecer aqui."
          />
        ) : (
          <ScrollArea className="max-h-[400px]">
            <ul className="divide-y divide-border/50 pr-3">
              {eventos.map((evento) => (
                <li key={evento.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="font-mono text-xs text-muted-foreground">
                    {format(new Date(evento.created_at), "dd/MM/yyyy HH:mm:ss", { locale: ptBR })}
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {actionLabels[evento.action] ?? evento.action}
                  </Badge>
                  <span className="text-sm">{getUserName(evento.user_id)}</span>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}
