import { useMemo, useCallback, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { User, Activity, Clock, FileText, Settings } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { useAuditLogsByActionComAtualizacao, useAuditLogsByDateRangeComAtualizacao, useRecentAuditLogsComAtualizacao } from "@/hooks/useAudit";
import { useProfiles } from "@/hooks/useProfiles";
import { PageShell } from "@/components/navigation";
import { AuditFilters, actionLabels } from "@/components/audit/AuditFilters";
import { AuditPagination, AuditTable } from "@/components/audit/AuditTable";
import { SavedFiltersBar } from "@/components/filters/SavedFiltersBar";
import type { AuditAction } from "@/services/auditService";
import type { SavedFilterPayload } from "@/services/savedFiltersService";
import { format } from "date-fns";
import { paginar, usePaginaUrl } from "@/hooks/useUrlState";

/** Entidade dos filtros salvos desta pagina (`saved_filters.entity_type`). */
const ENTITY_TYPE = "audit_logs";

/** "yyyy-MM-dd" do banco -> Date local, sem o deslocamento de `new Date("2026-01-01")`. */
const paraData = (valor: unknown): Date | undefined =>
  typeof valor === "string" && valor ? new Date(`${valor}T00:00:00`) : undefined;

/** Aceita so "yyyy-MM-dd" real (13/45 vira invalido); o resto e ignorado. */
const dataDaUrl = (valor: string | null): Date | undefined => {
  if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return undefined;
  const data = paraData(valor);
  if (!data || Number.isNaN(data.getTime())) return undefined;
  return format(data, "yyyy-MM-dd") === valor ? data : undefined;
};

const CHAVES_FILTRO = ["q", "acao", "usuario", "de", "ate"] as const;

/** Linhas por pagina da tabela: evita rolar 500 registros para achar um. */
const POR_PAGINA = 25;

/** Acao usada so para manter a chave da consulta estavel; ela fica desligada. */
const ACAO_DESLIGADA = "user_login" as AuditAction;

export default function AuditLogs() {
  // Filtros na URL (link do suporte + Voltar preservando a lista). A URL tem
  // precedencia sobre o filtro salvo padrao: quem colou um link ve o link.
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedAction = searchParams.get("acao") ?? "all";
  const selectedUserId = searchParams.get("usuario") ?? "all";
  const searchQuery = searchParams.get("q") ?? "";
  const startDate = dataDaUrl(searchParams.get("de"));
  const endDate = dataDaUrl(searchParams.get("ate"));

  const definirFiltros = useCallback((parcial: Record<string, string | null>) => {
    const proximos = new URLSearchParams(searchParams);
    for (const [chave, valor] of Object.entries(parcial)) {
      if (valor === null || valor === "") proximos.delete(chave);
      else proximos.set(chave, valor);
    }
    // Mudar filtro volta para a primeira pagina: a pagina 7 do filtro antigo
    // nao existe no novo.
    proximos.delete("page");
    setSearchParams(proximos, { replace: true });
  }, [searchParams, setSearchParams]);

  const setSelectedAction = useCallback((valor: string) => definirFiltros({ acao: valor }), [definirFiltros]);
  const setSelectedUserId = useCallback((valor: string) => definirFiltros({ usuario: valor }), [definirFiltros]);
  const setSearchQuery = useCallback((valor: string) => definirFiltros({ q: valor }), [definirFiltros]);
  const setStartDate = useCallback((valor: Date | undefined) => definirFiltros({ de: valor ? format(valor, "yyyy-MM-dd") : null }), [definirFiltros]);
  const setEndDate = useCallback((valor: Date | undefined) => definirFiltros({ ate: valor ? format(valor, "yyyy-MM-dd") : null }), [definirFiltros]);

  // Intervalo completo vai para o banco: os 500 recentes nao alcancam um
  // periodo antigo e a tela mostrava "nenhum registro" sem explicar.
  const fimDoDia = useMemo(() => {
    if (!endDate) return undefined;
    const fim = new Date(endDate);
    fim.setHours(23, 59, 59, 999);
    return fim;
  }, [endDate]);
  const periodoCompleto = !!startDate && !!fimDoDia;

  const recentes = useRecentAuditLogsComAtualizacao(500, !periodoCompleto);
  const porPeriodo = useAuditLogsByDateRangeComAtualizacao(startDate, fimDoDia, 500);
  // Acao escolhida sem intervalo: a consulta leva a acao para o banco. Os 500
  // recentes sao do sistema inteiro, entao uma acao pouco frequente ficava de
  // fora e a tela dizia "nenhum registro" mesmo existindo historico.
  const acaoSelecionada = selectedAction !== "all" ? (selectedAction as AuditAction) : undefined;
  const porAcao = useAuditLogsByActionComAtualizacao(
    acaoSelecionada ?? ACAO_DESLIGADA,
    500,
    !!acaoSelecionada && !periodoCompleto,
  );
  const auditLogs = (periodoCompleto ? porPeriodo.data : acaoSelecionada ? porAcao.data : recentes.data) ?? [];
  const logsLoading = periodoCompleto ? porPeriodo.isLoading : acaoSelecionada ? porAcao.isLoading : recentes.isLoading;
  const logsAtualizando = periodoCompleto ? porPeriodo.atualizando : acaoSelecionada ? porAcao.atualizando : recentes.atualizando;
  // Erro de qualquer uma das tres consultas: a tela precisa avisar em vez de
  // parecer que nao existe registro de auditoria (etapa 124).
  const logsFalhou = porPeriodo.isError || porAcao.isError || recentes.isError;
  const recarregarLogs = () => Promise.all([porPeriodo.refetch(), porAcao.refetch(), recentes.refetch()]);
  const { data: profiles = [] } = useProfiles();

  const filteredLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      if (selectedAction !== "all" && log.action !== selectedAction) return false;
      if (selectedUserId !== "all" && log.user_id !== selectedUserId) return false;
      const logDate = new Date(log.created_at);
      if (startDate && logDate < startDate) return false;
      if (endDate) { const eod = new Date(endDate); eod.setHours(23, 59, 59, 999); if (logDate > eod) return false; }
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const profile = profiles.find((p) => p.id === log.user_id);
        const userName = profile?.display_name?.toLowerCase() || "";
        const actionLabel = actionLabels[log.action]?.toLowerCase() || "";
        const entityType = log.entity_type?.toLowerCase() || "";
        if (!userName.includes(query) && !actionLabel.includes(query) && !entityType.includes(query)) return false;
      }
      return true;
    });
  }, [auditLogs, selectedAction, selectedUserId, startDate, endDate, searchQuery, profiles]);

  // `?page=N` na URL: o admin abre um perfil da pagina 7 e o Voltar (ou F5)
  // devolve a mesma pagina.
  const [paginaUrl, irParaPagina] = usePaginaUrl();
  const resultado = useMemo(() => paginar(filteredLogs, paginaUrl, POR_PAGINA), [filteredLogs, paginaUrl]);

  // URL digitada a mao com pagina inexistente cai na ultima.
  useEffect(() => {
    if (resultado.pagina !== paginaUrl) irParaPagina(resultado.pagina);
  }, [resultado.pagina, paginaUrl, irParaPagina]);

  const getUserName = (userId: string) => profiles.find((p) => p.id === userId)?.display_name || "Usuário desconhecido";

  const clearFilters = () => {
    const proximos = new URLSearchParams(searchParams);
    CHAVES_FILTRO.forEach((chave) => proximos.delete(chave));
    proximos.delete("page");
    setSearchParams(proximos, { replace: true });
  };
  const hasActiveFilters = selectedAction !== "all" || selectedUserId !== "all" || !!searchQuery || !!startDate || !!endDate;

  const filtrosAtuais: SavedFilterPayload = useMemo(() => ({
    selectedAction,
    selectedUserId,
    searchQuery,
    startDate: startDate ? format(startDate, "yyyy-MM-dd") : null,
    endDate: endDate ? format(endDate, "yyyy-MM-dd") : null,
  }), [selectedAction, selectedUserId, searchQuery, startDate, endDate]);

  const aplicarFiltroSalvo = useCallback((f: SavedFilterPayload) => {
    setSelectedAction(typeof f.selectedAction === "string" && f.selectedAction ? f.selectedAction : "all");
    setSelectedUserId(typeof f.selectedUserId === "string" && f.selectedUserId ? f.selectedUserId : "all");
    setSearchQuery(typeof f.searchQuery === "string" ? f.searchQuery : "");
    setStartDate(paraData(f.startDate));
    setEndDate(paraData(f.endDate));
  }, [setSelectedAction, setSelectedUserId, setSearchQuery, setStartDate, setEndDate]);

  return (
    <PageShell
      margemPropria
      title="Logs de auditoria"
      subtitle="Histórico completo de ações do sistema"
      icon={<Settings className="h-6 w-6" />}
      backFallback="/admin"
      density="compact"
    >
      <div className="max-w-7xl mx-auto space-y-4 p-4 md:px-6 pb-24">

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total de logs", value: auditLogs.length, icon: FileText, bg: "bg-primary/10", color: "text-primary" },
            { label: "Filtrados", value: filteredLogs.length, icon: Activity, bg: "bg-success/10", color: "text-success" },
            { label: "Usuários ativos", value: new Set(auditLogs.map(l => l.user_id)).size, icon: User, bg: "bg-info/10", color: "text-info" },
            { label: "Última ação", value: auditLogs[0] ? format(new Date(auditLogs[0].created_at), "HH:mm") : "--:--", icon: Clock, bg: "bg-warning/10", color: "text-warning-strong" },
          ].map((stat) => (
            <Card key={stat.label} className="border-border/50">
              <CardContent className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg ${stat.bg} flex items-center justify-center`}><stat.icon className={`w-5 h-5 ${stat.color}`} /></div>
                  <div><p className="text-2xl font-bold">{stat.value}</p><p className="text-xs text-muted-foreground">{stat.label}</p></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <SavedFiltersBar
            entityType={ENTITY_TYPE}
            entityLabel="os logs de auditoria"
            currentFilters={filtrosAtuais}
            onApply={aplicarFiltroSalvo}
          />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <AuditFilters
            searchQuery={searchQuery} onSearchChange={setSearchQuery}
            selectedAction={selectedAction} onActionChange={setSelectedAction}
            selectedUserId={selectedUserId} onUserChange={setSelectedUserId}
            startDate={startDate} onStartDateChange={setStartDate}
            endDate={endDate} onEndDateChange={setEndDate}
            onClear={clearFilters} hasActiveFilters={hasActiveFilters} profiles={profiles}
          />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          {logsFalhou && (
            <ErrorState
              compact
              title="Não foi possível carregar os logs de auditoria"
              description="Verifique a conexão e tente de novo."
              onRetry={() => void recarregarLogs()}
            />
          )}
          <AuditTable logs={resultado.itens} isLoading={logsLoading} atualizando={logsAtualizando} getUserName={getUserName} />
          {!logsLoading && filteredLogs.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-center text-xs text-muted-foreground">
                Exibindo {resultado.primeiro}-{resultado.ultimo} de {resultado.total}
              </p>
              <AuditPagination pagina={resultado.pagina} totalPaginas={resultado.totalPaginas} irParaPagina={irParaPagina} />
            </div>
          )}
        </motion.div>
      </div>
    </PageShell>
  );
}
