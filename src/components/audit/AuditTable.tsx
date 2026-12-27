import { useState } from "react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Activity, FileText, History } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { useLocation, useSearchParams } from "react-router-dom";
import { AuditAction } from "@/hooks/useAudit";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { AuditEntityHistoryDialog, type EntidadeDaAuditoria } from "@/components/audit/AuditEntityHistoryDialog";
import { ErrorState } from "@/components/ui/error-state";

const actionLabels: Record<AuditAction, string> = {
  user_signup: "Cadastro", user_login: "Login", profile_update: "Atualização de Perfil",
  xp_gained: "XP ganho", level_up: "Subiu de Nível", coins_earned: "Moedas Ganhas",
  coins_spent: "Moedas Gastas", quest_created: "Missão criada", quest_updated: "Missão atualizada",
  quest_deleted: "Missão excluída", quest_assigned: "Missão Atribuída", quest_completed: "Missão Completa",
  kudos_given: "Kudos Enviado", kudos_received: "Kudos Recebido",
  achievement_unlocked: "Conquista desbloqueada", streak_updated: "Streak atualizado",
  department_created: "Departamento Criado", department_updated: "Departamento Atualizado",
  team_member_added: "Membro adicionado", team_member_removed: "Membro removido",
  role_assigned: "Cargo Atribuído", role_removed: "Cargo Removido",
};

const actionColors: Record<string, string> = {
  user_signup: "bg-success/20 text-success border-success/30",
  user_login: "bg-info/20 text-info border-info/30",
  profile_update: "bg-secondary/10 text-foreground border-secondary/30",
  xp_gained: "bg-success/20 text-success border-success/30",
  level_up: "bg-warning/20 text-warning-strong border-warning/30",
  coins_earned: "bg-warning/20 text-warning-strong border-warning/30",
  coins_spent: "bg-destructive/20 text-destructive border-destructive/30",
  quest_created: "bg-primary/20 text-primary border-primary/30",
  quest_updated: "bg-secondary/10 text-foreground border-secondary/30",
  quest_deleted: "bg-destructive/20 text-destructive border-destructive/30",
  quest_assigned: "bg-info/20 text-info border-info/30",
  quest_completed: "bg-success/20 text-success border-success/30",
  kudos_given: "bg-accent/10 text-foreground border-accent/30",
  kudos_received: "bg-accent/10 text-foreground border-accent/30",
  achievement_unlocked: "bg-warning/20 text-warning-strong border-warning/30",
  streak_updated: "bg-streak/20 text-streak border-streak/30",
  department_created: "bg-primary/20 text-primary border-primary/30",
  department_updated: "bg-secondary/10 text-foreground border-secondary/30",
  team_member_added: "bg-success/20 text-success border-success/30",
  team_member_removed: "bg-destructive/20 text-destructive border-destructive/30",
  role_assigned: "bg-info/20 text-info border-info/30",
  role_removed: "bg-destructive/20 text-destructive border-destructive/30",
};

interface AuditLog {
  id: string;
  created_at: string;
  user_id: string;
  action: AuditAction;
  entity_type: string;
  entity_id: string | null;
  metadata: unknown;
}

/**
 * Botoes da pagina anterior/proxima. Sao links de verdade (`href`): abrem em
 * nova aba (botao do meio/Ctrl+clique) apontando para a URL da pagina; o
 * clique normal usa `replace`, para trocar de pagina nao empilhar historico.
 */
export function AuditPagination({
  pagina,
  totalPaginas,
  irParaPagina,
}: {
  pagina: number;
  totalPaginas: number;
  irParaPagina: (pagina: number) => void;
}) {
  const [searchParams] = useSearchParams();
  const { pathname } = useLocation();
  const link = (nova: number) => {
    const proximos = new URLSearchParams(searchParams);
    if (nova <= 1) proximos.delete("page");
    else proximos.set("page", String(nova));
    const query = proximos.toString();
    return `${pathname}${query ? `?${query}` : ""}`;
  };

  return (
    <Pagination>
      <PaginationContent>
        <PaginationItem>
          {pagina > 1 ? (
            <PaginationPrevious
              className="gap-1 pl-2.5"
              aria-label="Página anterior"
              href={link(pagina - 1)}
              onClick={(e) => {
                e.preventDefault();
                irParaPagina(pagina - 1);
              }}
            >
              <span>Anterior</span>
            </PaginationPrevious>
          ) : (
            <span aria-disabled="true" className="px-3 text-sm text-muted-foreground">Anterior</span>
          )}
        </PaginationItem>
        <PaginationItem>
          <span className="px-3 text-sm text-muted-foreground">
            Página {pagina} de {totalPaginas}
          </span>
        </PaginationItem>
        <PaginationItem>
          {pagina < totalPaginas ? (
            <PaginationNext
              className="gap-1 pr-2.5"
              aria-label="Próxima página"
              href={link(pagina + 1)}
              onClick={(e) => {
                e.preventDefault();
                irParaPagina(pagina + 1);
              }}
            >
              <span>Próxima</span>
            </PaginationNext>
          ) : (
            <span aria-disabled="true" className="px-3 text-sm text-muted-foreground">Próxima</span>
          )}
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

interface AuditTableProps {
  logs: AuditLog[];
  isLoading: boolean;
  /** Nova consulta em andamento com as linhas anteriores ainda à vista. */
  atualizando?: boolean;
  getUserName: (userId: string) => string;
  /** Falha na consulta: mostra erro com "Tentar novamente" em vez de "nenhum registro" (etapa 124). */
  isError?: boolean;
  onRetry?: () => void;
}

export function AuditTable({ logs, isLoading, atualizando = false, getUserName, isError = false, onRetry }: AuditTableProps) {
  const [alvoDoHistorico, setAlvoDoHistorico] = useState<EntidadeDaAuditoria | null>(null);
  if (!isLoading && isError && logs.length === 0) {
    return (
      <ErrorState
        compact
        title="Não foi possível carregar os logs de auditoria"
        description="Verifique a conexão e tente de novo."
        onRetry={onRetry}
      />
    );
  }

  if (isLoading) {
    return (
      <Card className="border-border/50">
        <CardHeader><CardTitle className="flex items-center gap-2"><Activity className="w-5 h-5 text-primary" />Registros de auditoria</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 p-3">
                <Skeleton className="h-4 w-32" /><Skeleton className="h-4 w-24" /><Skeleton className="h-6 w-20 rounded-full" /><Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/50 relative overflow-hidden">
      {/* Troca de filtro: barra fina no topo no lugar de skeleton (etapa 66). */}
      {atualizando && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-primary/15"
        >
          <div className="h-full w-1/3 animate-pulse bg-primary" />
          <span className="sr-only">Atualizando registros...</span>
        </div>
      )}
      <CardHeader><CardTitle className="flex items-center gap-2"><Activity className="w-5 h-5 text-primary" />Registros de auditoria</CardTitle></CardHeader>
      <CardContent className={atualizando ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {logs.length === 0 ? (
          <EmptyState
            variant="no-results"
            icon={FileText}
            title="Nenhum registro com esses filtros"
            description="Ajuste o período, o usuário ou a ação para ver os registros de auditoria."
          />
        ) : (
          <ScrollArea className="h-[560px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[190px]">Data/Hora</TableHead>
                  <TableHead className="w-[180px]">Usuário</TableHead>
                  <TableHead className="w-[180px]">Ação</TableHead>
                  <TableHead className="w-[120px]">Entidade</TableHead>
                  <TableHead>Detalhes</TableHead>
                  <TableHead className="w-[110px]">Histórico</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log, index) => (
                  <motion.tr key={log.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.02 }} className="border-b border-border/50 hover:bg-muted/50 transition-colors">
                    <TableCell className="whitespace-nowrap py-2 text-sm tabular-nums">{format(new Date(log.created_at), "dd/MM/yyyy HH:mm:ss", { locale: ptBR })}</TableCell>
                    <TableCell className="py-2"><span className="block max-w-[180px] truncate text-sm font-medium" title={getUserName(log.user_id)}>{getUserName(log.user_id)}</span></TableCell>
                    <TableCell className="py-2"><Badge variant="outline" className={`text-xs ${actionColors[log.action] || ""}`}>{actionLabels[log.action] || log.action}</Badge></TableCell>
                    <TableCell className="py-2"><span className="text-sm text-muted-foreground">{log.entity_type}</span></TableCell>
                    <TableCell className="max-w-[200px] truncate py-2 text-xs text-muted-foreground">{log.entity_id || "-"}</TableCell>
                    <TableCell className="py-2">
                      {log.entity_id ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs"
                          onClick={() => setAlvoDoHistorico({ entityType: log.entity_type, entityId: log.entity_id as string })}
                        >
                          <History className="h-3.5 w-3.5" />
                          Ver
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </TableCell>
                  </motion.tr>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        )}
      </CardContent>
      {alvoDoHistorico && (
        <AuditEntityHistoryDialog
          alvo={alvoDoHistorico}
          onOpenChange={(aberto) => { if (!aberto) setAlvoDoHistorico(null); }}
          getUserName={getUserName}
        />
      )}
    </Card>
  );
}
