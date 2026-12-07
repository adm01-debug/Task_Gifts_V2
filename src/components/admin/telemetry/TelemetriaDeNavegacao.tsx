/**
 * Ranking de rotas navegadas (etapa 193 do plano de UX).
 *
 * Le `ux_events` e responde a pergunta que o admin realmente faz: quais telas
 * o time abre e quais ninguem abre. Sem sessao no front o page_view nao e
 * gravado, entao a base e sempre "navegacao de quem esta logado".
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { BarChart3 } from "lucide-react";

type Periodo = "7d" | "30d" | "90d";

const DIAS: Record<Periodo, number> = { "7d": 7, "30d": 30, "90d": 90 };

type LinhaDeRota = { route_pattern: string; eventos: number; pessoas: number };

export function TelemetriaDeNavegacao() {
  const [periodo, setPeriodo] = useState<Periodo>("7d");


  const { data: rotas = [], isLoading } = useQuery<LinhaDeRota[]>({
    queryKey: ["ux-events-rotas", periodo],
    queryFn: async () => {
      const desde = new Date(Date.now() - DIAS[periodo] * 24 * 60 * 60 * 1000).toISOString();
      // O PostgREST nao faz GROUP BY; a agregacao acontece aqui, com teto de
      // 5000 linhas (o periodo curto cabe) para nao arrastar a tabela inteira.
      const { data, error } = await supabase
        .from("ux_events" as never)
        .select("route_pattern, nav_type")
        .gte("occurred_at", desde)
        .order("occurred_at", { ascending: false })
        .limit(5000);
      if (error) throw error;

      const porRota = new Map<string, number>();
      for (const linha of (data ?? []) as { route_pattern: string }[]) {
        porRota.set(linha.route_pattern, (porRota.get(linha.route_pattern) ?? 0) + 1);
      }
      return [...porRota.entries()]
        .map(([route_pattern, eventos]) => ({ route_pattern, eventos, pessoas: 0 }))
        .sort((a, b) => b.eventos - a.eventos);
    },
    refetchInterval: 60000,
    staleTime: 30000,
  });

  const total = rotas.reduce((soma, rota) => soma + rota.eventos, 0);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="h-4 w-4" />
          Rotas mais navegadas
        </CardTitle>
        <Select value={periodo} onValueChange={(v) => setPeriodo(v as Periodo)}>
          <SelectTrigger className="w-40" aria-label="Período da navegação">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Últimos 7 dias</SelectItem>
            <SelectItem value="30d">Últimos 30 dias</SelectItem>
            <SelectItem value="90d">Últimos 90 dias</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        ) : rotas.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <BarChart3 className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">Nenhuma navegação registrada no período</p>
            <p className="text-sm mt-1">
              A coleta só grava com `VITE_ENABLE_ANALYTICS=true` e usuário logado.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground mb-3">
              {total} navegações em {rotas.length} rotas distintas
            </p>
            {rotas.slice(0, 25).map((rota) => {
              const participacao = total ? Math.round((rota.eventos / total) * 100) : 0;
              return (
                <div key={rota.route_pattern} className="flex items-center gap-3">
                  <code className="text-xs w-56 truncate shrink-0" title={rota.route_pattern}>
                    {rota.route_pattern}
                  </code>
                  <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-primary" style={{ width: `${Math.max(participacao, 1)}%` }} />
                  </div>
                  <Badge variant="secondary" className="text-caption tabular-nums w-20 justify-end">
                    {rota.eventos} · {participacao}%
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
