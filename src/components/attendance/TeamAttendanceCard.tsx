import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTeamAttendance } from "@/hooks/useAttendance";
import { useRBAC } from "@/hooks/useRBAC";

interface TeamAttendanceCardProps {
  /** Dia inicial no formato yyyy-MM-dd; por padrão, hoje. */
  date?: string;
}

/**
 * Visão de quem já registrou o ponto do dia. `useTeamAttendance` existia com a
 * query pronta e zero consumidores; a RLS só libera a leitura do time para
 * admin/manager ("Managers can view team attendance"), por isso o card se
 * esconde para os demais papéis em vez de mostrar uma lista vazia.
 */
export const TeamAttendanceCard = ({ date }: TeamAttendanceCardProps) => {
  const { isAdmin, isManager } = useRBAC();
  const podeVerTime = isAdmin || isManager;
  const [dia, setDia] = useState(date ?? format(new Date(), "yyyy-MM-dd"));
  const { data, isLoading, isError, refetch, isFetching } = useTeamAttendance(dia, podeVerTime);

  if (!podeVerTime) return null;

  const registros = data?.records ?? [];

  return (
    <Card className="border-border/50 bg-card/50">
      <CardHeader className="flex flex-row items-start justify-between gap-4 flex-wrap">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Ponto do time
          </CardTitle>
          <CardDescription>
            {data
              ? `${data.totalCheckins} check-in${data.totalCheckins === 1 ? "" : "s"} · ${data.punctualRate.toFixed(0)}% pontuais`
              : "Quem do time já registrou o ponto no dia"}
          </CardDescription>
        </div>
        <Input
          type="date"
          aria-label="Dia do ponto do time"
          className="w-40"
          value={dia}
          onChange={(evento) => setDia(evento.target.value)}
        />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : isError ? (
          <div className="flex items-center justify-between gap-4 rounded-md border border-destructive/30 bg-destructive/5 p-3">
            <p className="text-sm">Não foi possível carregar o ponto do time.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              Tentar novamente
            </Button>
          </div>
        ) : registros.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ninguém registrou ponto neste dia.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Colaborador</TableHead>
                <TableHead>Entrada</TableHead>
                <TableHead>Saída</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {registros.map((registro) => (
                <TableRow key={registro.id}>
                  <TableCell className="font-medium">
                    {registro.profile?.display_name || "Colaborador sem nome"}
                  </TableCell>
                  <TableCell>{format(parseISO(registro.check_in), "HH:mm")}</TableCell>
                  <TableCell>{registro.check_out ? format(parseISO(registro.check_out), "HH:mm") : "—"}</TableCell>
                  <TableCell>
                    <Badge variant={registro.is_punctual ? "default" : "destructive"}>
                      {registro.is_punctual ? "Pontual" : `${registro.late_minutes}min de atraso`}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};
