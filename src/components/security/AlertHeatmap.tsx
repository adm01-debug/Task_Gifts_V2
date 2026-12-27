import { Fragment, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Flame, Download } from "lucide-react";
import { toCSV, downloadCSV } from "@/lib/csvExport";
import { format } from "date-fns";
import { GraficoAcessivel } from "@/components/ui/dados-do-grafico";

interface HeatmapRow {
  dow: number;
  hour: number;
  total: number;
  critical_count: number;
  high_count: number;
}

const DOW_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function AlertHeatmap() {
  const { data, isLoading } = useQuery({
    queryKey: ["alert-heatmap-30d"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_alert_heatmap_30d");
      if (error) throw error;
      return (data ?? []) as HeatmapRow[];
    },
    staleTime: 10 * 60 * 1000,
  });

  const { grid, max, peak } = useMemo<{
    grid: Record<string, HeatmapRow>;
    max: number;
    peak: HeatmapRow | null;
  }>(() => {
    const g: Record<string, HeatmapRow> = {};
    let m = 0;
    let p: HeatmapRow | null = null;
    (data ?? []).forEach((r) => {
      g[`${r.dow}-${r.hour}`] = r;
      if (r.total > m) { m = r.total; p = r; }
    });
    return { grid: g, max: m, peak: p };
  }, [data]);

  const comAlerta = (data ?? [])
    .filter((r) => r.total > 0)
    .sort((a, b) => a.dow - b.dow || a.hour - b.hour);
  const quando = (r: HeatmapRow) => `${DOW_LABELS[r.dow]} ${String(r.hour).padStart(2, "0")}h`;
  const totalAlertas = comAlerta.reduce((soma, r) => soma + r.total, 0);
  const totalCriticos = comAlerta.reduce((soma, r) => soma + r.critical_count, 0);

  const cellColor = (total: number) => {
    if (total === 0 || max === 0) return "bg-muted/40";
    const intensity = total / max;
    if (intensity > 0.75) return "bg-destructive text-destructive-foreground";
    if (intensity > 0.5) return "bg-warning text-warning-foreground";
    if (intensity > 0.25) return "bg-warning/40 text-foreground";
    return "bg-muted text-foreground";
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Flame className="w-4 h-4 text-warning-strong" />
          Heatmap de Alertas — últimos 30 dias
          {peak && (
            <span className="ml-auto text-xs font-normal text-muted-foreground">
              Pico: {DOW_LABELS[peak.dow]} {String(peak.hour).padStart(2, "0")}h ({peak.total})
            </span>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2"
            disabled={!data || data.length === 0}
            onClick={() => {
              const csv = toCSV(
                (data ?? []).map((r) => ({
                  dia_semana: DOW_LABELS[r.dow],
                  hora: String(r.hour).padStart(2, "0"),
                  total: r.total,
                  criticos: r.critical_count,
                  altos: r.high_count,
                }))
              );
              downloadCSV(`heatmap_alertas_${format(new Date(), "yyyyMMdd")}.csv`, csv);
            }}
          >
            <Download className="w-3.5 h-3.5 mr-1" /> CSV
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : max === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            Sem alertas no período. 🎉
          </p>
        ) : (
          <div className="overflow-x-auto">
            <GraficoAcessivel
              titulo="Heatmap de Alertas — últimos 30 dias"
              dados={comAlerta.map((r) => ({
                quando: quando(r),
                total: r.total,
                criticos: r.critical_count,
                altos: r.high_count,
              }))}
              rotulo="quando"
              series={[
                { chave: "total", nome: "Alertas" },
                { chave: "criticos", nome: "Críticos" },
                { chave: "altos", nome: "Altos" },
              ]}
              resumo={`${totalAlertas} alerta(s), ${totalCriticos} crítico(s)${peak ? `. Pico: ${quando(peak)}, com ${peak.total}` : ""}.`}
            >
              {/* A grade solta não diz dia nem hora ao leitor de tela: a tabela diz. */}
              <div aria-hidden="true">
                <div className="inline-grid gap-[2px]" style={{ gridTemplateColumns: "auto repeat(24, minmax(26px, 1fr))" }}>
                  <div />
                  {Array.from({ length: 24 }, (_, h) => (
                    <div key={h} className="text-caption text-center text-muted-foreground">
                      {h % 3 === 0 ? String(h).padStart(2, "0") : ""}
                    </div>
                  ))}
                  {DOW_LABELS.map((label, dow) => (
                    <Fragment key={`row-${dow}`}>
                      <div className="text-caption pr-1 text-right text-muted-foreground self-center">
                        {label}
                      </div>
                      {Array.from({ length: 24 }, (_, hour) => {
                        const cell = grid[`${dow}-${hour}`];
                        const total = cell?.total ?? 0;
                        return (
                          <div
                            key={`${dow}-${hour}`}
                            title={`${label} ${String(hour).padStart(2, "0")}h — ${total} alerta(s)${cell?.critical_count ? ` · ${cell.critical_count} crítico(s)` : ""}`}
                            // 26x22: cabe "99" em 12px; com 20x20 o número sumia.
                            className={`flex h-[22px] items-center justify-center overflow-hidden rounded-sm text-caption tabular-nums ${cellColor(total)}`}
                          >
                            {total > 0 ? total : ""}
                          </div>
                        );
                      })}
                    </Fragment>
                  ))}
                </div>
                <div className="flex items-center gap-3 mt-3 text-caption text-muted-foreground">
                  <span>Menos</span>
                  <span className="w-4 h-3 rounded-sm bg-muted/40" />
                  <span className="w-4 h-3 rounded-sm bg-muted" />
                  <span className="w-4 h-3 rounded-sm bg-warning/40" />
                  <span className="w-4 h-3 rounded-sm bg-warning" />
                  <span className="w-4 h-3 rounded-sm bg-destructive" />
                  <span>Mais</span>
                </div>
              </div>
            </GraficoAcessivel>
          </div>
        )}
      </CardContent>
    </Card>
  );
}