import { useMemo, useState } from "react";
import { Plus, ShieldCheck, Target, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageShell } from "@/components/navigation";
import { SEOHead } from "@/components/SEOHead";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import {
  CreateMarketDialog,
  GoalBetDialog,
  PredictionAdminRow,
  PredictionOverviewCards,
  SettleMarketDialog,
  PredictionWatchdogPanel,
} from "@/components/prediction";
import {
  usePredictionAdminEvents,
  usePredictionMarkets,
} from "@/hooks/usePredictionMarkets";
import { summarizeMarkets, type PredictionStateView } from "@/lib/predictionAdmin";
import { runWatchdog, type WatchedMarket } from "@/lib/predictionWatchdog";
import type { PredictionMarketRow } from "@/services/predictionMarketService";
import { EmptyState } from "@/components/ui/empty-state";

const EVENT_LABEL: Record<string, string> = {
  created: "Mercado criado",
  published: "Publicado",
  locked: "Travado",
  auto_locked: "Travado automaticamente",
  voided: "Anulado (reembolso integral)",
  settled: "Apurado",
};

const STATUS_FILTERS = [
  { value: "all", label: "Todos" },
  { value: "draft", label: "Rascunhos" },
  { value: "open", label: "Abertos" },
  { value: "locked", label: "Travados" },
  { value: "settled", label: "Apurados" },
  { value: "voided", label: "Anulados" },
] as const;

export default function PredictionAdminPage() {
  const { data: markets, isLoading } = usePredictionMarkets();
  const { data: events } = usePredictionAdminEvents();
  const [createOpen, setCreateOpen] = useState(false);
  const [goalBetOpen, setGoalBetOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [settleTarget, setSettleTarget] = useState<PredictionMarketRow | null>(null);
  const [duplicarDe, setDuplicarDe] = useState<PredictionMarketRow | null>(null);

  const rows = useMemo(() => markets ?? [], [markets]);
  const overview = useMemo(() => {
    const views: PredictionStateView[] = rows.map((market) => ({
      status: market.status,
      locksAt: market.locks_at,
      optionCount: market.options?.length ?? 0,
      totalPool: market.total_pool,
    }));
    return summarizeMarkets(views, Date.now());
  }, [rows]);

  const watchdog = useMemo(() => {
    const watched: WatchedMarket[] = rows.map((market) => ({
      id: market.id,
      title: market.title,
      status: market.status,
      locksAt: market.locks_at,
      totalPool: market.total_pool,
    }));
    return runWatchdog(watched, Date.now());
  }, [rows]);

  const visibleRows = useMemo(
    () => (statusFilter === "all" ? rows : rows.filter((m) => m.status === statusFilter)),
    [rows, statusFilter],
  );

  return (
    <>
      <SEOHead
        title="Governança do mercado de previsões | task gifts"
        description="Crie, publique, trave e apure mercados de previsão com trilha auditável."
      />
      <PageShell
        title="Governança de previsões"
        subtitle="Criação, publicação, travamento e apuração com trilha auditável completa."
        icon={<ShieldCheck className="h-5 w-5" />}
        backFallback="/previsoes"
      >
        <SectionErrorBoundary sectionName="Governança de previsões">
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={`admin-skeleton-${index}`} className="h-20 rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setGoalBetOpen(true)}>
                  <Target className="mr-1 h-4 w-4" /> Aposta de meta
                </Button>
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="mr-1 h-4 w-4" /> Novo mercado
                </Button>
              </div>
              <PredictionOverviewCards overview={overview} />
              <PredictionWatchdogPanel report={watchdog} />

              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Mercados
                </h2>
                <Tabs value={statusFilter} onValueChange={setStatusFilter}>
                  <TabsList className="w-full">
                    {STATUS_FILTERS.map((filter) => (
                      <TabsTrigger key={filter.value} value={filter.value}>
                        {filter.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
                {visibleRows.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border/60">
                    {rows.length === 0 ? (
                      <EmptyState
                        compact
                        icon={TrendingUp}
                        title="Nenhum mercado de aposta ainda"
                        description="Crie um rascunho de mercado para o time começar a palpitar."
                      />
                    ) : (
                      <EmptyState
                        compact
                        variant="no-results"
                        title="Nenhum mercado neste status"
                        description="Troque a aba para ver os mercados de outro status."
                      />
                    )}
                  </div>
                ) : (
                  visibleRows.map((market) => (
                    <PredictionAdminRow
                      key={market.id}
                      market={market}
                      onSettle={setSettleTarget}
                      onDuplicate={setDuplicarDe}
                    />
                  ))
                )}
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Trilha auditável
                </h2>
                <div className="divide-y divide-border/60 rounded-xl border border-border/60 bg-card/40">
                  {(events ?? []).length === 0 ? (
                    <EmptyState
                      compact
                      title="Nenhuma ação registrada ainda"
                      description="Criar ou apurar um mercado gera o primeiro registro."
                    />
                  ) : (
                    (events ?? []).map((event) => (
                      <div key={event.id} className="flex items-center justify-between gap-3 p-3">
                        <span className="text-sm text-foreground">
                          {EVENT_LABEL[event.action] ?? event.action}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(event.created_at).toLocaleString("pt-BR")}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}
        </SectionErrorBoundary>
      </PageShell>

      <CreateMarketDialog
        open={createOpen}
        onOpenChange={(aberto) => {
          setCreateOpen(aberto);
          if (!aberto) setDuplicarDe(null);
        }}
        duplicandoDe={duplicarDe}
      />
      <GoalBetDialog open={goalBetOpen} onOpenChange={setGoalBetOpen} />
      <SettleMarketDialog
        market={settleTarget}
        open={!!settleTarget}
        onOpenChange={(open) => !open && setSettleTarget(null)}
      />
    </>
  );
}