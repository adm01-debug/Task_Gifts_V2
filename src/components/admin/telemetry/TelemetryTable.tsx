import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, Gauge } from "lucide-react";
import { type TelemetryRow, formatDuration, formatTime } from "@/pages/AdminTelemetria";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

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
            <EmptyState compact icon={Gauge} title="Nenhuma consulta lenta" description="A coleta roda de 6 em 6 horas no banco. Vazio aqui significa que nenhuma query de tabela ou função passou do limite no período." />
            <p className="text-sm mt-1">Isso é bom! O sistema está performando bem.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead>Quando</TableHead>
                  <TableHead>Operação</TableHead>
                  <TableHead>Tabela ou função</TableHead>
                  <TableHead className="text-right">Duração</TableHead>
                  <TableHead className="text-right">Registros</TableHead>
                  <TableHead className="text-right">Limite</TableHead>
                  <TableHead className="text-right">Deslocamento</TableHead>
                  <TableHead>Contagem</TableHead>
                  <TableHead>Severidade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">{formatTime(row.created_at)}</TableCell>
                    <TableCell><Badge variant="outline" className="font-mono text-xs">{row.operation}</Badge></TableCell>
                    <TableCell className="font-mono text-xs font-medium">{row.rpc_name || row.table_name || "-"}</TableCell>
                    <TableCell className="text-right font-mono font-semibold tabular-nums">
                      <span className={row.duration_ms >= 8000 ? "text-destructive" : row.duration_ms >= 3000 ? "text-warning-strong" : ""}>{formatDuration(row.duration_ms)}</span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">{row.record_count ?? "-"}</TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums text-muted-foreground">{row.query_limit ?? "-"}</TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums text-muted-foreground">{row.query_offset ?? "-"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{row.count_mode || "-"}</TableCell>
                    <TableCell>{getSeverityBadge(row.severity)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
