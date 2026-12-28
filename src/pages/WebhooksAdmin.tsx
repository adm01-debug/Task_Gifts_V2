import { GraficoAcessivel } from "@/components/ui/dados-do-grafico";
import { comRegiaoPrincipal } from "@/components/navigation/comRegiaoPrincipal";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { invokeEdgeSafe } from "@/lib/requestId";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Activity, AlertTriangle, CheckCircle2, Webhook, ShieldAlert, Zap, Plus, Pencil, RotateCw, Filter, KeyRound, LineChart as LineChartIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, BarChart, Bar } from "recharts";
import { EditWebhookDialog } from "@/components/webhooks/EditWebhookDialog";
import { BulkRotateDialog } from "@/components/webhooks/BulkRotateDialog";
import { PageContainer } from "@/components/navigation/PageContainer";
import { getErrorMessage } from "@/lib/errorMessages";
import { EmptyState } from "@/components/ui/empty-state";
import { formatNumber } from "@/lib/format";

interface WebhookStat {
  subscription_id: string;
  subscription_name: string | null;
  subscription_url: string | null;
  total_deliveries: number;
  successful_deliveries: number;
  failed_deliveries: number;
  success_rate_pct: number | null;
  avg_duration_ms: number | null;
  p50_duration_ms: number | null;
  p95_duration_ms: number | null;
  p99_duration_ms: number | null;
  max_duration_ms: number | null;
  avg_attempts: number | null;
  last_delivery_at: string | null;
}

interface HourlyPoint {
  bucket: string;
  total: number;
  successful: number;
  failed: number;
  avg_duration_ms: number | null;
  p95_duration_ms: number | null;
}

interface HourlyBySubscription {
  subscription_id: string;
  subscription_name: string | null;
  subscription_url: string | null;
  total_deliveries: number;
  successful_deliveries: number;
  failed_deliveries: number;
  success_rate_pct: number | null;
}

const HEALTH_THRESHOLD = 90;
const HEALTH_MIN_SAMPLE = 5;

function WebhooksAdmin() {
  const [pingingId, setPingingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [onlyRotating, setOnlyRotating] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);

  const { data, isLoading, error } = useQuery<WebhookStat[]>({
    queryKey: ["webhook-delivery-stats-24h"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_webhook_delivery_stats_24h");
      if (error) throw error;
      return (data as WebhookStat[]) || [];
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const { data: hourly, isLoading: hourlyLoading } = useQuery<HourlyPoint[]>({
    queryKey: ["webhook-delivery-hourly-24h"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_webhook_delivery_hourly_24h");
      if (error) throw error;
      return ((data as HourlyPoint[]) || []).map((p) => ({
        ...p,
        bucket: new Date(p.bucket).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        total: Number(p.total),
        successful: Number(p.successful),
        failed: Number(p.failed),
        avg_duration_ms: p.avg_duration_ms !== null ? Number(p.avg_duration_ms) : null,
        p95_duration_ms: p.p95_duration_ms !== null ? Number(p.p95_duration_ms) : null,
      }));
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const { data: lastHour } = useQuery<HourlyBySubscription[]>({
    queryKey: ["webhook-delivery-stats-1h"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_webhook_delivery_stats_1h" as never);
      if (error) throw error;
      return (data as HourlyBySubscription[]) || [];
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const { data: rotations, isLoading: rotationsLoading, isError: rotationsError } = useQuery<Array<{ id: string; secret_next_expires_at: string | null }>>({
    queryKey: ["webhook-pending-rotations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("webhook_subscriptions")
        .select("id, secret_next_expires_at")
        .not("secret_next", "is", null);
      if (error) throw error;
      return (data as Array<{ id: string; secret_next_expires_at: string | null }>) || [];
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const rotationMap = new Map((rotations || []).map((r) => [r.id, r.secret_next_expires_at]));

  const degraded = (lastHour || []).filter(
    (s) =>
      Number(s.total_deliveries) >= HEALTH_MIN_SAMPLE &&
      Number(s.success_rate_pct ?? 100) < HEALTH_THRESHOLD,
  );

  const filteredData = (data || []).filter((row) =>
    onlyRotating ? rotationMap.has(row.subscription_id) : true,
  );

  const totals = (data || []).reduce(
    (acc, s) => {
      acc.total += Number(s.total_deliveries || 0);
      acc.ok += Number(s.successful_deliveries || 0);
      acc.fail += Number(s.failed_deliveries || 0);
      return acc;
    },
    { total: 0, ok: 0, fail: 0 },
  );
  const globalSuccess = totals.total > 0 ? ((totals.ok / totals.total) * 100).toFixed(2) : "—";

  const pingSubscription = async (id: string, name: string | null) => {
    setPingingId(id);
    const t = toast.loading(`Enviando ping para ${name || id.slice(0, 8)}…`);
    try {
      const { error } = await invokeEdgeSafe("webhook-ping", {
        maxAttempts: 1, // o dispatcher ja controla o limite de tentativas da assinatura
        body: {
          subscription_id: id,
          event_type: "test.ping",
          payload: {
            source: "webhooks-admin",
            sent_at: new Date().toISOString(),
            message: "Teste enviado manualmente pela pessoa administradora",
          },
        },
      });
      if (error) throw new Error(error.message);
      toast.success("Ping enviado — verifique a timeline em alguns segundos", { id: t });
    } catch (e) {
      toast.error(`Falha ao enviar ping: ${getErrorMessage(e)}`, { id: t });
    } finally {
      setPingingId(null);
    }
  };

  return (
    <PageContainer className="px-4 py-8 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 shrink-0 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
            <Webhook className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Monitoramento de integrações</h1>
            <p className="text-sm text-muted-foreground">Métricas de entrega das últimas 24 horas — atualiza a cada 60s.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="outline">
            <Link to="/admin/webhooks/executive"><LineChartIcon className="w-4 h-4 mr-1.5" />Saúde executiva 7d</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/admin/webhooks/new"><Plus className="w-4 h-4 mr-1.5" />Nova assinatura</Link>
          </Button>
        </div>
      </header>

      {degraded.length > 0 && (
        <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
          <ShieldAlert className="h-4 w-4" />
          <AlertTitle>
            {degraded.length === 1
              ? "1 assinatura degradada na última hora"
              : `${degraded.length} assinaturas degradadas na última hora`}
          </AlertTitle>
          <AlertDescription>
            Taxa de sucesso abaixo de {HEALTH_THRESHOLD}% (amostra mínima de {HEALTH_MIN_SAMPLE} entregas):
            <ul className="mt-2 space-y-1 text-sm">
              {degraded.map((d) => (
                <li key={d.subscription_id} className="flex items-center justify-between gap-3">
                  <span className="font-medium truncate">{d.subscription_name || d.subscription_url || d.subscription_id}</span>
                  <span className="tabular-nums whitespace-nowrap">
                    {formatNumber(Number(d.success_rate_pct ?? 0), 1)}% · {d.failed_deliveries}/{d.total_deliveries} falhas
                  </span>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground flex items-center gap-2"><Activity className="w-4 h-4" />Total de entregas</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{totals.total}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-success" />Taxa de sucesso global</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{globalSuccess}{globalSuccess !== "—" ? "%" : ""}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-destructive" />Falhas nas Últimas 24h</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold text-destructive">{totals.fail}</p></CardContent>
        </Card>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Volume de entregas por hora</CardTitle></CardHeader>
          <CardContent className="h-72">
            {hourlyLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <>
              <GraficoAcessivel titulo="Volume de entregas por hora" dados={hourly} rotulo="bucket" series={[{ chave: "successful", nome: "Sucesso" }, { chave: "failed", nome: "Falhas" }]}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart accessibilityLayer data={hourly || []}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                    <XAxis dataKey="bucket" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                    <Legend />
                    <Bar dataKey="successful" name="Sucesso" stackId="a" fill="hsl(var(--primary))" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="failed" name="Falhas" stackId="a" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </GraficoAcessivel>
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Latência por Hora (ms)</CardTitle></CardHeader>
          <CardContent className="h-72">
            {hourlyLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <>
              <GraficoAcessivel titulo="Latência por hora (ms)" dados={hourly} rotulo="bucket" series={[{ chave: "avg_duration_ms", nome: "Média" }, { chave: "p95_duration_ms", nome: "P95" }]}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart accessibilityLayer data={hourly || []}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                    <XAxis dataKey="bucket" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                    <Legend />
                    <Line type="monotone" dataKey="avg_duration_ms" name="Média" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="p95_duration_ms" name="P95" stroke="hsl(var(--destructive))" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </GraficoAcessivel>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>Detalhamento por assinatura</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {selected.size > 0 && (
              <Button size="sm" variant="outline" onClick={() => setBulkOpen(true)}>
                <KeyRound className="w-4 h-4 mr-1.5" />Rotacionar {selected.size}
              </Button>
            )}
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Label htmlFor="only-rotating" className="text-sm cursor-pointer">
              Somente com rotação pendente
              {rotationMap.size > 0 && (
                <Badge variant="secondary" className="ml-2">{rotationMap.size}</Badge>
              )}
            </Label>
            <Switch id="only-rotating" checked={onlyRotating} onCheckedChange={setOnlyRotating} />
          </div>
        </CardHeader>
        <CardContent>
          {isLoading || (onlyRotating && rotationsLoading) ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : error ? (
            <p className="text-sm text-destructive">Não foi possível carregar as métricas: {(error as Error).message}</p>
          ) : onlyRotating && rotationsError && !rotations ? (
            <p className="text-sm text-destructive">
              Não foi possível verificar as rotações pendentes. Desligue o filtro para ver as assinaturas.
            </p>
          ) : filteredData.length === 0 && data?.length ? (
            <EmptyState
              compact
              variant="no-results"
              title="Nenhuma assinatura com rotação pendente nesta lista"
              description="Há entregas nas últimas 24h em outras assinaturas."
              action={{ label: "Desligar o filtro", onClick: () => setOnlyRotating(false) }}
            />
          ) : filteredData.length === 0 ? (
            <EmptyState
              compact
              title="Nenhuma entrega registrada nas últimas 24h"
              description="As entregas aparecem aqui quando um evento assinado for disparado."
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8">
                      <Checkbox
                        checked={filteredData.length > 0 && filteredData.every((r) => selected.has(r.subscription_id))}
                        onCheckedChange={(v) => {
                          const next = new Set(selected);
                          if (v) filteredData.forEach((r) => next.add(r.subscription_id));
                          else filteredData.forEach((r) => next.delete(r.subscription_id));
                          setSelected(next);
                        }}
                        aria-label="Selecionar todas"
                      />
                    </TableHead>
                    <TableHead>Assinatura</TableHead>
                    <TableHead>Rotação</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Sucesso</TableHead>
                    <TableHead className="text-right">P50 (ms)</TableHead>
                    <TableHead className="text-right">P95 (ms)</TableHead>
                    <TableHead className="text-right">P99 (ms)</TableHead>
                    <TableHead className="text-right">Tentativas</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((row) => {
                    const rate = Number(row.success_rate_pct ?? 0);
                    const rateVariant = rate >= 99 ? "default" : rate >= 90 ? "secondary" : "destructive";
                    const rotationExpires = rotationMap.get(row.subscription_id);
                    const hasRotation = rotationMap.has(row.subscription_id);
                    let rotationLabel = "—";
                    if (hasRotation) {
                      if (rotationExpires) {
                        const ms = new Date(rotationExpires).getTime() - Date.now();
                        if (ms <= 0) rotationLabel = "Expirando";
                        else {
                          const h = Math.floor(ms / 3_600_000);
                          const m = Math.floor((ms % 3_600_000) / 60_000);
                          rotationLabel = h > 0 ? `${h}h ${m}m` : `${m}m`;
                        }
                      } else rotationLabel = "Ativa";
                    }
                    return (
                      <TableRow key={row.subscription_id} className="hover:bg-muted/40">
                        <TableCell>
                          <Checkbox
                            checked={selected.has(row.subscription_id)}
                            onCheckedChange={(v) => {
                              const next = new Set(selected);
                              if (v) next.add(row.subscription_id); else next.delete(row.subscription_id);
                              setSelected(next);
                            }}
                            aria-label={`Selecionar ${row.subscription_name || row.subscription_id}`}
                          />
                        </TableCell>
                        <TableCell>
                          <Link to={`/admin/webhooks/${row.subscription_id}`} className="block hover:underline">
                            <div className="font-medium">{row.subscription_name || "—"}</div>
                            <div className="text-xs text-muted-foreground truncate max-w-xs">{row.subscription_url}</div>
                          </Link>
                        </TableCell>
                        <TableCell>
                          {hasRotation ? (
                            <Badge variant="outline" className="border-warning/40 text-warning-strong dark:text-warning-strong gap-1">
                              <RotateCw className="w-3 h-3" />
                              {rotationLabel}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{row.total_deliveries}</TableCell>
                        <TableCell className="text-right"><Badge variant={rateVariant}>{formatNumber(rate, 1)}%</Badge></TableCell>
                        <TableCell className="text-right tabular-nums">{row.p50_duration_ms ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">{row.p95_duration_ms ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">{row.p99_duration_ms ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(Number(row.avg_attempts ?? 0), 2)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2"
                            onClick={() => pingSubscription(row.subscription_id, row.subscription_name)}
                            disabled={pingingId === row.subscription_id}
                            title="Enviar teste para este endereço"
                          >
                            <Zap className={`w-3.5 h-3.5 mr-1 ${pingingId === row.subscription_id ? "animate-pulse" : ""}`} />
                            Testar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 ml-1"
                            onClick={() => { setEditingId(row.subscription_id); setEditOpen(true); }}
                            title="Editar assinatura"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
      <EditWebhookDialog
        subscriptionId={editingId}
        open={editOpen}
        onOpenChange={(o) => { setEditOpen(o); if (!o) setEditingId(null); }}
      />
      <BulkRotateDialog
        open={bulkOpen}
        onOpenChange={(o) => { setBulkOpen(o); if (!o) setSelected(new Set()); }}
        selected={filteredData.filter((r) => selected.has(r.subscription_id)).map((r) => ({ id: r.subscription_id, name: r.subscription_name }))}
      />
    </PageContainer>
  );
}

export default comRegiaoPrincipal(WebhooksAdmin);
