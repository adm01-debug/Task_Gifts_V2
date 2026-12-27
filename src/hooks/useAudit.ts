import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { auditService, AuditAction, AuditLog } from "@/services/auditService";

export const auditKeys = {
  all: ["audit"] as const,
  byUser: (userId: string) => [...auditKeys.all, "user", userId] as const,
  byAction: (action: AuditAction) => [...auditKeys.all, "action", action] as const,
  byEntity: (entityType: string, entityId: string) => [...auditKeys.all, "entity", entityType, entityId] as const,
  recent: () => [...auditKeys.all, "recent"] as const,
  byDateRange: (de: Date | undefined, ate: Date | undefined) =>
    [...auditKeys.all, "periodo", de?.toISOString() ?? "-", ate?.toISOString() ?? "-"] as const,
};

export function useAuditLogsByUser(userId: string, limit = 50) {
  return useQuery({
    queryKey: auditKeys.byUser(userId),
    queryFn: () => auditService.getByUserId(userId, limit),
    enabled: !!userId,
  });
}

export function useAuditLogsByAction(action: AuditAction, limit = 50, enabled = true) {
  return useQuery({
    queryKey: auditKeys.byAction(action),
    queryFn: () => auditService.getByAction(action, limit),
    enabled,
    // Mesma semantica de `useRecentAuditLogs` (etapa 66): trocar de filtro
    // mantem as linhas antigas esmaecidas ate a nova consulta chegar.
    placeholderData: keepPreviousData,
  });
}

/** `atualizando` da consulta por acao: igual ao das versoes de recentes/periodo. */
export function useAuditLogsByActionComAtualizacao(action: AuditAction, limit = 500, enabled = true) {
  const consulta = useAuditLogsByAction(action, limit, enabled);
  return {
    ...consulta,
    atualizando: consulta.isFetching && consulta.isPlaceholderData,
  };
}

export function useAuditLogsByEntity(entityType: string, entityId: string, limit = 50) {
  return useQuery({
    queryKey: auditKeys.byEntity(entityType, entityId),
    queryFn: () => auditService.getByEntity(entityType, entityId, limit),
    enabled: !!entityType && !!entityId,
  });
}

/**
 * Versao para telas com filtro/paginacao no cliente: `atualizando` fica true
 * enquanto a nova consulta chega e as linhas antigas ainda estao na tela.
 */
export function useRecentAuditLogsComAtualizacao(limit = 100, enabled = true) {
  return useRecentAuditLogsEstado(limit, enabled);
}

/** Igual a `useRecentAuditLogsComAtualizacao`, expondo tambem o erro da consulta (etapa 124). */
export function useRecentAuditLogsEstado(limit = 100, enabled = true) {
  const consulta = useRecentAuditLogs(limit, enabled);
  return {
    ...consulta,
    atualizando: consulta.isFetching && consulta.isPlaceholderData,
  };
}

export function useRecentAuditLogs(limit = 100, enabled = true) {
  return useQuery({
    queryKey: auditKeys.recent(),
    queryFn: () => auditService.getRecent(limit),
    enabled,
    // Ao trocar de filtro/pagina a tabela continua mostrando os registros
    // anteriores (esmaecidos) em vez de sumir — etapa 66.
    placeholderData: keepPreviousData,
  });
}


/**
 * Registros de um intervalo fechado (usado quando a tela tem `de` e `ate`).
 *
 * `getRecent(500)` so alcanca os 500 ultimos eventos do sistema: filtrar por
 * um periodo antigo na tela devolvia vazio sem avisar. Com o intervalo na
 * consulta, o banco resolve o recorte.
 */
export function useAuditLogsByDateRange(de: Date | undefined, ate: Date | undefined, limit = 500) {
  return useQuery({
    queryKey: auditKeys.byDateRange(de, ate),
    queryFn: () => auditService.getByDateRange(de as Date, ate as Date, limit),
    enabled: !!de && !!ate,
    placeholderData: keepPreviousData,
  });
}

/** `atualizando` do intervalo: mesma semantica da versao de recentes (etapa 66). */
export function useAuditLogsByDateRangeComAtualizacao(de: Date | undefined, ate: Date | undefined, limit = 500) {
  const consulta = useAuditLogsByDateRange(de, ate, limit);
  return {
    ...consulta,
    atualizando: consulta.isFetching && consulta.isPlaceholderData,
  };
}

export { auditService };
export type { AuditAction, AuditLog };
