import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, Database, Gauge } from "lucide-react";
import { type TelemetryRow, formatDuration, formatTime } from "@/pages/AdminTelemetria";
import { EmptyState } from "@/components/ui/empty-state";

interface TelemetryTableProps {
  rows: TelemetryRow[];
  isLoading: boolean;
  getSeverityBadge: (severity: string) => React.ReactNode;
}

export function TelemetryTable({ rows, isLoading, getSeverityBadge }: TelemetryTableProps) {
  return (
    <Card>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-4 space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (<Skeleton key={i} className="h-12 w-full" />))}
          </div>
        ) : rows.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Activity className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <EmptyState compact icon={Gauge} title="Nenhuma consulta lenta" description="Sinal bom: nenhuma query passou do limite de tempo no período." />
            <p className="text-sm mt-1">Isso é bom! O sistema está performando bem.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left p-3 font-medium text-muted-foreground">Quando</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Operação</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Tabela/RPC</th>
                  <th className="text-right p-3 font-medium text-muted-foreground">Duração</th>
                  <th className="text-right p-3 font-medium text-muted-foreground">Records</th>
                  <th className="text-right p-3 font-medium text-muted-foreground">Limit</th>
                  <th className="text-right p-3 font-medium text-muted-foreground">Offset</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Count</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Severidade</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-border/30 hover:bg-muted/20 transition-colors">
                    <td className="p-3 text-xs text-muted-foreground whitespace-nowrap font-mono">{formatTime(row.created_at)}</td>
                    <td className="p-3"><Badge variant="outline" className="text-caption font-mono">{row.operation}</Badge></td>
                    <td className="p-3 font-mono text-xs font-medium">{row.rpc_name || row.table_name || "-"}</td>
                    <td className="p-3 text-right font-mono font-bold tabular-nums">
                      <span className={row.duration_ms >= 8000 ? "text-destructive" : row.duration_ms >= 3000 ? "text-yellow-600" : ""}>{formatDuration(row.duration_ms)}</span>
                    </td>
                    <td className="p-3 text-right font-mono text-xs tabular-nums">{row.record_count ?? "-"}</td>
                    <td className="p-3 text-right font-mono text-xs tabular-nums text-muted-foreground">{row.query_limit ?? "-"}</td>
                    <td className="p-3 text-right font-mono text-xs tabular-nums text-muted-foreground">{row.query_offset ?? "-"}</td>
                    <td className="p-3 text-xs text-muted-foreground">{row.count_mode || "-"}</td>
                    <td className="p-3">{getSeverityBadge(row.severity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface TopOffendersProps {
  offenders: [string, { count: number; totalMs: number; maxMs: number }][];
}

export function TopOffenders({ offenders }: TopOffendersProps) {
  if (offenders.length === 0) return null;

  return (
    <Card>
      <div className="p-4 pb-3">
        <h3 className="text-base font-semibold flex items-center gap-2">
          <Database className="h-4 w-4" />Tabelas mais problemáticas
        </h3>
      </div>
      <CardContent className="pt-0">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {offenders.map(([name, stats]) => (
            <div key={name} className="p-3 rounded-lg border border-border/50 bg-muted/30">
              <p className="font-mono text-sm font-medium truncate" title={name}>{name}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs text-muted-foreground">{stats.count}× alertas</span>
                <span className="text-xs text-destructive">max {formatDuration(stats.maxMs)}</span>
              </div>
              <p className="text-caption text-muted-foreground mt-0.5">média: {formatDuration(Math.round(stats.totalMs / stats.count))}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
