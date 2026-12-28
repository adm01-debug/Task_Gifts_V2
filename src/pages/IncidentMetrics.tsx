import { DadosDoGrafico } from "@/components/ui/dados-do-grafico";
import { comRegiaoPrincipal } from "@/components/navigation/comRegiaoPrincipal";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Activity, Clock, Timer, Download, Settings2, Save, Trash2, Plus } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { BackLink } from "@/components/navigation/BackLink";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";

import { CHART_COLORS } from "@/hooks/useChartColors";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SkeletonList } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { slaTargetsService } from "@/services/slaTargetsService";
import { getErrorMessage } from "@/lib/errorMessages";
type SlaTarget = {
  id: string;
  alert_type: string;
  mtta_target_seconds: number | null;
  mttr_target_seconds: number | null;
  notes: string | null;
};

type Row = {
  week_start: string;
  alert_type: string;
  incidents: number;
  acknowledged: number;
  resolved: number;
  mtta_seconds: number | null;
  mttr_seconds: number | null;
  p95_mttr_seconds: number | null;
  mtta_target_seconds: number | null;
  mttr_target_seconds: number | null;
  mtta_breached: boolean | null;
  mttr_breached: boolean | null;
};

/** Etapa 136: o selo de SLA e o mesmo na tabela (desktop) e no card (celular). */
function SlaBadge({ row }: { row: Row }) {
  if (row.mtta_target_seconds == null && row.mttr_target_seconds == null) {
    return <span className="text-caption text-muted-foreground">sem SLA</span>;
  }
  if (row.mtta_breached || row.mttr_breached) {
    return <Badge variant="outline" className="bg-destructive/15 text-destructive border-destructive/30">breach</Badge>;
  }
  return <Badge variant="outline" className="bg-success/10 text-success border-success/40">ok</Badge>;
}

function fmtDuration(sec: number | null | undefined) {
  if (sec == null || Number.isNaN(sec)) return "—";
  if (sec < 60) return `${Math.round(sec)}s`;
  if (sec < 3600) return `${Math.round(sec / 60)}min`;
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

function IncidentMetrics() {
  const [days, setDays] = useState("30");
  const [typeFilter, setTypeFilter] = useState("all");
  const [slaOpen, setSlaOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const t = searchParams.get("type");
    if (t && t !== typeFilter) setTypeFilter(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const current = searchParams.get("type") ?? "all";
    if (typeFilter !== current) {
      const next = new URLSearchParams(searchParams);
      if (typeFilter === "all") next.delete("type"); else next.set("type", typeFilter);
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter]);

  const { data = [], isLoading, refetch, isError, error } = useQuery({
    queryKey: ["incident-metrics", days],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_incident_metrics", { p_days: Number(days) });
      if (error) throw error;
      return (data ?? []) as Row[];
    },
    refetchInterval: 60_000,
  });

  const types = useMemo(() => Array.from(new Set(data.map((r) => r.alert_type))).sort(), [data]);
  const filtered = useMemo(
    () => (typeFilter === "all" ? data : data.filter((r) => r.alert_type === typeFilter)),
    [data, typeFilter]
  );
  // Etapa 136: abaixo de 768px a tabela de 9 colunas vira lista de cards — rolar
  // a tabela na horizontal escondia justamente a coluna de SLA.
  const ehCelular = useIsMobile();

  const totals = useMemo(() => {
    let inc = 0, ack = 0, res = 0, mttaSum = 0, mttaN = 0, mttrSum = 0, mttrN = 0;
    let mttaBreaches = 0, mttrBreaches = 0;
    for (const r of filtered) {
      inc += r.incidents; ack += r.acknowledged; res += r.resolved;
      if (r.mtta_seconds != null) { mttaSum += r.mtta_seconds * r.acknowledged; mttaN += r.acknowledged; }
      if (r.mttr_seconds != null) { mttrSum += r.mttr_seconds * r.resolved; mttrN += r.resolved; }
      if (r.mtta_breached) mttaBreaches += 1;
      if (r.mttr_breached) mttrBreaches += 1;
    }
    return {
      incidents: inc,
      ackRate: inc > 0 ? Math.round((ack / inc) * 100) : 0,
      resRate: inc > 0 ? Math.round((res / inc) * 100) : 0,
      mtta: mttaN > 0 ? mttaSum / mttaN : null,
      mttr: mttrN > 0 ? mttrSum / mttrN : null,
      breaches: mttaBreaches + mttrBreaches,
    };
  }, [filtered]);

  const trend = useMemo(() => {
    const byWeek = new Map<string, { week: string; incidents: number; mtta: number | null; mttr: number | null; ackW: number; resW: number; mttaSum: number; mttrSum: number }>();
    for (const r of filtered) {
      const k = r.week_start;
      const entry = byWeek.get(k) ?? { week: k, incidents: 0, mtta: null, mttr: null, ackW: 0, resW: 0, mttaSum: 0, mttrSum: 0 };
      entry.incidents += r.incidents;
      if (r.mtta_seconds != null) { entry.mttaSum += r.mtta_seconds * r.acknowledged; entry.ackW += r.acknowledged; }
      if (r.mttr_seconds != null) { entry.mttrSum += r.mttr_seconds * r.resolved; entry.resW += r.resolved; }
      byWeek.set(k, entry);
    }
    return Array.from(byWeek.values())
      .map((e) => ({
        week: new Date(e.week).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
        incidents: e.incidents,
        mtta_min: e.ackW > 0 ? +(e.mttaSum / e.ackW / 60).toFixed(1) : null,
        mttr_min: e.resW > 0 ? +(e.mttrSum / e.resW / 60).toFixed(1) : null,
      }))
      .sort((a, b) => a.week.localeCompare(b.week));
  }, [filtered]);

  const exportCSV = () => {
    const rows = [["week_start", "alert_type", "incidents", "acknowledged", "resolved", "mtta_seconds", "mttr_seconds", "p95_mttr_seconds"]];
    filtered.forEach((r) => rows.push([
      r.week_start, r.alert_type, String(r.incidents), String(r.acknowledged), String(r.resolved),
      r.mtta_seconds?.toFixed(0) ?? "", r.mttr_seconds?.toFixed(0) ?? "", r.p95_mttr_seconds?.toFixed(0) ?? "",
    ]));
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `incident-metrics-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container mx-auto p-6 max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <BackLink to="/admin/security-runbook" label="Runbook de segurança" />
          <h1 className="text-3xl font-bold mt-1 flex items-center gap-2">
            <Activity className="h-6 w-6 text-primary" aria-hidden /> Métricas de incidentes
          </h1>
          <p className="text-muted-foreground text-sm">Tempo para reconhecer, tempo para resolver e P95, por semana e por tipo de alerta.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={days} onValueChange={setDays}>
            <SelectTrigger className="h-9 w-[9.5rem]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Últimos 7 dias</SelectItem>
              <SelectItem value="30">Últimos 30 dias</SelectItem>
              <SelectItem value="90">Últimos 90 dias</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-9 w-[13rem]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os tipos</SelectItem>
              {types.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => refetch()}>Atualizar</Button>
          <Button variant="outline" size="sm" onClick={exportCSV} disabled={filtered.length === 0}>
            <Download className="w-3.5 h-3.5 mr-1" /> CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => setSlaOpen(true)}>
            <Settings2 className="w-3.5 h-3.5 mr-1" /> Metas SLA
          </Button>
        </div>
      </div>

      <SlaTargetsDrawer open={slaOpen} onOpenChange={setSlaOpen} knownTypes={types} onSaved={() => refetch()} />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">Incidentes</div>
          <div className="text-xl font-semibold tabular-nums md:text-2xl">{totals.incidents}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> MTTA (média)</div>
          <div className="text-xl font-semibold tabular-nums md:text-2xl">{fmtDuration(totals.mtta)}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground flex items-center gap-1"><Timer className="w-3 h-3" /> MTTR (média)</div>
          <div className="text-xl font-semibold tabular-nums md:text-2xl">{fmtDuration(totals.mttr)}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-xs text-muted-foreground">Ack rate</div>
          <div className="text-xl font-semibold tabular-nums md:text-2xl">{totals.ackRate}%</div>
        </CardContent></Card>
        <Card className={totals.breaches > 0 ? "border-destructive/40" : undefined}>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> SLA breaches</div>
            <div className={`text-xl font-semibold tabular-nums md:text-2xl ${totals.breaches > 0 ? "text-destructive" : ""}`}>{totals.breaches}</div>
            <div className="text-caption text-muted-foreground mt-0.5">Resolved rate: {totals.resRate}%</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Tendência semanal</CardTitle></CardHeader>
        <CardContent>
          <div className="w-full h-72">
            <ResponsiveContainer>
              <LineChart accessibilityLayer data={trend} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="week" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis yAxisId="left" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis yAxisId="right" orientation="right" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="incidents" stroke="hsl(var(--primary))" name="Incidentes" strokeWidth={2} />
                <Line yAxisId="right" type="monotone" dataKey="mtta_min" stroke={CHART_COLORS[1]} name="MTTA (min)" strokeWidth={2} strokeDasharray="6 4" dot={{ r: 3, fill: CHART_COLORS[1] }} />
                <Line yAxisId="right" type="monotone" dataKey="mttr_min" stroke={CHART_COLORS[0]} name="MTTR (min)" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
            <DadosDoGrafico titulo="Tendência semanal" dados={trend} rotulo="semana" series={[{ chave: "incidents", nome: "Incidentes" }, { chave: "mtta_min", nome: "MTTA (min)" }, { chave: "mttr_min", nome: "MTTR (min)" }]} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Detalhamento por semana × tipo</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          {isLoading ? (
            <div aria-busy="true" aria-label="Carregando incidentes">
              <SkeletonList items={4} />
            </div>
          ) : isError ? (
            <ErrorState
              compact
              title="Não foi possível carregar os incidentes"
              description={error instanceof Error ? error.message : "Verifique a conexão e tente de novo."}
              onRetry={() => void refetch()}
            />
          ) : filtered.length === 0 ? (
            <div className="text-sm text-muted-foreground py-6 text-center">Sem incidentes no período.</div>
          ) : ehCelular ? (
            <ul className="space-y-3" aria-label="Detalhamento por semana e tipo">
              {filtered.map((r, i) => (
                <li
                  key={i}
                  className={cn(
                    "rounded-xl border border-border p-3 space-y-2",
                    (r.mtta_breached || r.mttr_breached) && "bg-destructive/5 border-destructive/30",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{new Date(r.week_start).toLocaleDateString("pt-BR")}</span>
                    <SlaBadge row={r} />
                  </div>
                  <Badge variant="outline" className="font-mono text-caption">{r.alert_type}</Badge>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    <div className="flex justify-between"><dt className="text-muted-foreground">Incidentes</dt><dd className="font-semibold">{r.incidents}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Ack</dt><dd>{r.acknowledged}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Resolved</dt><dd>{r.resolved}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">P95 MTTR</dt><dd>{fmtDuration(r.p95_mttr_seconds)}</dd></div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">MTTA</dt>
                      <dd className={r.mtta_breached ? "text-destructive font-semibold" : undefined}>
                        {fmtDuration(r.mtta_seconds)}
                        {r.mtta_target_seconds != null && <span className="text-muted-foreground"> / {fmtDuration(r.mtta_target_seconds)}</span>}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">MTTR</dt>
                      <dd className={r.mttr_breached ? "text-destructive font-semibold" : undefined}>
                        {fmtDuration(r.mttr_seconds)}
                        {r.mttr_target_seconds != null && <span className="text-muted-foreground"> / {fmtDuration(r.mttr_target_seconds)}</span>}
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          ) : (
            /* Sem o wrapper, a tabela empurra a largura da página inteira no
               celular e o usuário rola o layout todo para ver a última coluna. */
            <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-xs text-muted-foreground border-b">
                <tr>
                  <th className="text-left py-2 px-2">Semana</th>
                  <th className="text-left py-2 px-2">Tipo</th>
                  <th className="text-right py-2 px-2">Incidentes</th>
                  <th className="text-right py-2 px-2">Ack</th>
                  <th className="text-right py-2 px-2">Resolved</th>
                  <th className="text-right py-2 px-2">MTTA</th>
                  <th className="text-right py-2 px-2">MTTR</th>
                  <th className="text-right py-2 px-2">P95 MTTR</th>
                  <th className="text-right py-2 px-2">SLA</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, i) => (
                  <tr key={i} className={`border-b last:border-0 hover:bg-muted/40 ${r.mtta_breached || r.mttr_breached ? "bg-destructive/5" : ""}`}>
                    <td className="py-2 px-2">{new Date(r.week_start).toLocaleDateString("pt-BR")}</td>
                    <td className="py-2 px-2"><Badge variant="outline" className="font-mono text-caption">{r.alert_type}</Badge></td>
                    <td className="py-2 px-2 text-right font-semibold">{r.incidents}</td>
                    <td className="py-2 px-2 text-right">{r.acknowledged}</td>
                    <td className="py-2 px-2 text-right">{r.resolved}</td>
                    <td className={`py-2 px-2 text-right ${r.mtta_breached ? "text-destructive font-semibold" : ""}`}>
                      {fmtDuration(r.mtta_seconds)}
                      {r.mtta_target_seconds != null && (
                        <div className="text-caption text-muted-foreground">/ {fmtDuration(r.mtta_target_seconds)}</div>
                      )}
                    </td>
                    <td className={`py-2 px-2 text-right ${r.mttr_breached ? "text-destructive font-semibold" : ""}`}>
                      {fmtDuration(r.mttr_seconds)}
                      {r.mttr_target_seconds != null && (
                        <div className="text-caption text-muted-foreground">/ {fmtDuration(r.mttr_target_seconds)}</div>
                      )}
                    </td>
                    <td className="py-2 px-2 text-right text-muted-foreground">{fmtDuration(r.p95_mttr_seconds)}</td>
                    <td className="py-2 px-2 text-right">
                      <SlaBadge row={r} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SlaTargetsDrawer({
  open,
  onOpenChange,
  knownTypes,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  knownTypes: string[];
  onSaved: () => void;
}) {
  const qc = useQueryClient();
  const { data: targets = [], isLoading } = useQuery({
    queryKey: ["sla-targets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sla_targets")
        .select("id, alert_type, mtta_target_seconds, mttr_target_seconds, notes")
        .order("alert_type");
      if (error) throw error;
      return (data ?? []) as SlaTarget[];
    },
    enabled: open,
  });

  const [drafts, setDrafts] = useState<Record<string, Partial<SlaTarget>>>({});
  const [newType, setNewType] = useState("");
  const [newMtta, setNewMtta] = useState("");
  const [newMttr, setNewMttr] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [removerMeta, setRemoverMeta] = useState<SlaTarget | null>(null);

  const setDraft = (id: string, patch: Partial<SlaTarget>) =>
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const saveMutation = useMutation({
    mutationFn: async (t: SlaTarget) => {
      const d = drafts[t.id] ?? {};
      const mtta = d.mtta_target_seconds ?? t.mtta_target_seconds;
      const mttr = d.mttr_target_seconds ?? t.mttr_target_seconds;
      const { error } = await supabase
        .from("sla_targets")
        .update({
          mtta_target_seconds: mtta ?? undefined,
          mttr_target_seconds: mttr ?? undefined,
          notes: (d.notes ?? t.notes) ?? undefined,
        })
        .eq("id", t.id);
      if (error) throw error;
    },
    onSuccess: (_d, t) => {
      toast.success(`Meta atualizada: ${t.alert_type}`);
      setDrafts((prev) => { const n = { ...prev }; delete n[t.id]; return n; });
      qc.invalidateQueries({ queryKey: ["sla-targets"] });
      onSaved();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? getErrorMessage(e) : "Falha ao salvar"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await slaTargetsService.remove(id);
    },
    onSuccess: () => {
      toast.success("Meta removida");
      qc.invalidateQueries({ queryKey: ["sla-targets"] });
      onSaved();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? getErrorMessage(e) : "Falha ao remover"),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const type = newType.trim();
      if (!type) throw new Error("Informe o alert_type");
      const mtta = Number(newMtta);
      const mttr = Number(newMttr);
      if (!Number.isFinite(mtta) || mtta <= 0) throw new Error("MTTA inválido (segundos)");
      if (!Number.isFinite(mttr) || mttr <= 0) throw new Error("MTTR inválido (segundos)");
      await slaTargetsService.create({
        alert_type: type,
        mtta_target_seconds: Math.round(mtta),
        mttr_target_seconds: Math.round(mttr),
        notes: newNotes.trim() || null,
      });
    },
    onSuccess: () => {
      toast.success("Meta criada");
      setNewType(""); setNewMtta(""); setNewMttr(""); setNewNotes("");
      qc.invalidateQueries({ queryKey: ["sla-targets"] });
      onSaved();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? getErrorMessage(e) : "Falha ao criar"),
  });

  const existingTypes = new Set(targets.map((t) => t.alert_type));
  const suggestions = knownTypes.filter((t) => !existingTypes.has(t));

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2"><Settings2 className="w-5 h-5" /> Metas SLA por tipo de alerta</SheetTitle>
            <SheetDescription>
              Valores em segundos. MTTA = tempo até acknowledge · MTTR = tempo até resolução.
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 space-y-6">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Plus className="w-4 h-4" /> Nova meta</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-3">
                    <Label htmlFor="incident-metrics-1" className="text-xs">Tipo de alerta</Label>
                    <Input id="incident-metrics-1" value={newType} onChange={(e) => setNewType(e.target.value)} placeholder="Ex.: taxa de consumo (janela curta)" list="sla-suggestions" />
                    <datalist id="sla-suggestions">
                      {suggestions.map((s) => <option key={s} value={s} />)}
                    </datalist>
                  </div>
                  <div>
                    <Label htmlFor="incident-metrics-2" className="text-xs">MTTA (s)</Label>
                    <Input id="incident-metrics-2" inputMode="numeric" value={newMtta} onChange={(e) => setNewMtta(e.target.value)} placeholder="300" />
                  </div>
                  <div>
                    <Label htmlFor="incident-metrics-3" className="text-xs">MTTR (s)</Label>
                    <Input id="incident-metrics-3" inputMode="numeric" value={newMttr} onChange={(e) => setNewMttr(e.target.value)} placeholder="1800" />
                  </div>
                  <div className="col-span-1 flex items-end">
                    <Button size="sm" className="w-full" onClick={() => createMutation.mutate()} disabled={createMutation.isPending}>
                      <Plus className="w-3.5 h-3.5 mr-1" /> Criar
                    </Button>
                  </div>
                </div>
                <div>
                  <Label htmlFor="incident-metrics-4" className="text-xs">Notas</Label>
                  <Input id="incident-metrics-4" value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="Descrição / referência do runbook" />
                </div>
              </CardContent>
            </Card>

            <div className="space-y-3">
              {isLoading ? (
                <div aria-busy="true" aria-label="Carregando metas">
                  <SkeletonList items={3} />
                </div>
              ) : targets.length === 0 ? (
                <EmptyState
                  compact
                  icon={Target}
                  title="Nenhuma meta de incidentes ainda"
                  description="Defina metas de SLA para acompanhar a resposta e a resolução."
                />
              ) : targets.map((t) => {
                const d = drafts[t.id] ?? {};
                const dirty = Object.keys(d).length > 0;
                return (
                  <Card key={t.id} className={dirty ? "border-primary/50" : undefined}>
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className="font-mono text-caption">{t.alert_type}</Badge>
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="outline" disabled={!dirty || saveMutation.isPending} onClick={() => saveMutation.mutate(t)}>
                            <Save className="w-3.5 h-3.5 mr-1" /> Salvar
                          </Button>
                          <Button size="sm" variant="ghost" aria-label={`Remover meta de ${t.alert_type}`} className="text-destructive hover:text-destructive"
                            onClick={() => setRemoverMeta(t)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label htmlFor="incident-metrics-5" className="text-xs">MTTA (s)</Label>
                          <Input id="incident-metrics-5"
                            inputMode="numeric"
                            value={String(d.mtta_target_seconds ?? t.mtta_target_seconds ?? "")}
                            onChange={(e) => setDraft(t.id, { mtta_target_seconds: e.target.value === "" ? null : Number(e.target.value) })}
                          />
                        </div>
                        <div>
                          <Label htmlFor="incident-metrics-6" className="text-xs">MTTR (s)</Label>
                          <Input id="incident-metrics-6"
                            inputMode="numeric"
                            value={String(d.mttr_target_seconds ?? t.mttr_target_seconds ?? "")}
                            onChange={(e) => setDraft(t.id, { mttr_target_seconds: e.target.value === "" ? null : Number(e.target.value) })}
                          />
                        </div>
                      </div>
                      <div>
                        <Label htmlFor="incident-metrics-7" className="text-xs">Notas</Label>
                        <Input id="incident-metrics-7"
                          value={d.notes ?? t.notes ?? ""}
                          onChange={(e) => setDraft(t.id, { notes: e.target.value })}
                        />
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </SheetContent>
      </Sheet>

        <ConfirmDialog
          open={removerMeta !== null}
          onOpenChange={(aberto) => { if (!aberto) setRemoverMeta(null); }}
          variant="danger"
          title={`Remover meta para ${removerMeta?.alert_type ?? ""}?`}
          description="Alertas desse tipo passam a ficar sem tempo alvo de atendimento e resolução."
          confirmText="Remover meta"
          cancelText="Manter"
          onConfirm={() => { if (removerMeta) deleteMutation.mutate(removerMeta.id); setRemoverMeta(null); }}
          onCancel={() => setRemoverMeta(null)}
          loading={deleteMutation.isPending}
        />
  </>
  );
}

export default comRegiaoPrincipal(IncidentMetrics);
