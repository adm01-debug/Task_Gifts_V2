import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { auditService, AuditAction, AuditLog } from "@/services/auditService";

export const auditKeys = {
  all: ["audit"] as const,
  byUser: (userId: string) => [...auditKeys.all, "user", userId] as const,
  byAction: (action: AuditAction) => [...auditKeys.all, "action", action] as const,
  byEntity: (entityType: string, entityId: string) => [...auditKeys.all, "entity", entityType, entityId] as const,
  recent: () => [...auditKeys.all, "recent"] as const,
};

export function useAuditLogsByUser(userId: string, limit = 50) {
  return useQuery({
    queryKey: auditKeys.byUser(userId),
    queryFn: () => auditService.getByUserId(userId, limit),
    enabled: !!userId,
  });
}

export function useAuditLogsByAction(action: AuditAction, limit = 50) {
  return useQuery({
    queryKey: auditKeys.byAction(action),
    queryFn: () => auditService.getByAction(action, limit),
  });
}

export function useAuditLogsByEntity(entityType: string, entityId: string, limit = 50) {
  return useQuery({
    queryKey: auditKeys.byEntity(entityType, entityId),
    queryFn: () => auditService.getByEntity(entityType, entityId, limit),
    enabled: !!entityType && !!entityId,
  });
}

export function useRecentAuditLogs(limit = 100) {
  return useQuery({
    queryKey: auditKeys.recent(),
    queryFn: () => auditService.getRecent(limit),
    // Ao trocar de filtro/pagina a tabela continua mostrando os registros
    // anteriores (esmaecidos) em vez de sumir — etapa 66.
    placeholderData: keepPreviousData,
  });
}

/**
 * Versao para telas com filtro/paginacao no cliente: `atualizando` fica true
 * enquanto a nova consulta chega e as linhas antigas ainda estao na tela.
 */
export function useRecentAuditLogsComAtualizacao(limit = 100) {
  const consulta = useRecentAuditLogs(limit);
  return {
    ...consulta,
    atualizando: consulta.isFetching && consulta.isPlaceholderData,
  };
}

export { auditService };
export type { AuditAction, AuditLog };
