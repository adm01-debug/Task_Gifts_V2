import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableCaption, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  carregarNavegacao,
  MINIMO_PARA_KPI,
  resumirNavegacao,
  type LinhaDeNavegacao,
} from "@/services/saudeDaNavegacaoService";

/**
 * Etapa 197 do plano de UX: painel "Saude da navegacao".
 *
 * Le so a view agregada de `ux_events` (nenhum `user_id`). Toda metrica com
 * menos de 5 amostras aparece como "dados insuficientes" — uma porcentagem
 * calculada sobre 2 pessoas engana mais do que informa.
 */

const PERIODOS = [
  { valor: "1", rotulo: "1 hora" },
  { valor: "6", rotulo: "6 horas" },
  { valor: "24", rotulo: "24 horas" },
  { valor: "168", rotulo: "7 dias" },
] as const;

function porcentagem(parte: number, total: number): string | null {
  if (total < MINIMO_PARA_KPI) return null;
  return `${Math.round((parte / total) * 100)}%`;
}

function Kpi({
  titulo,
  valor,
  detalhe,
}: {
  titulo: string;
  valor: string | null;
  detalhe: string;
}) {
  return <StatCard label={titulo} value={valor ?? "dados insuficientes"} hint={detalhe} variant="plano" />;
}

function TabelaProblematicas({ linhas }: { linhas: LinhaDeNavegacao[] }) {
  if (linhas.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma rota com problema no período.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableCaption className="sr-only">Top 10 rotas com problema</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Rota</TableHead>
            <TableHead>Visitas</TableHead>
            <TableHead>404</TableHead>
            <TableHead>Voltar rápido</TableHead>
            <TableHead>Abandono de formulário</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {linhas.map((linha) => (
            <TableRow key={linha.rota}>
              <TableCell>
                <code className="text-xs">{linha.rota}</code>
              </TableCell>
              <TableCell>{linha.views}</TableCell>
              <TableCell>{linha.naoEncontradas}</TableCell>
              <TableCell>
                <Badge variant="secondary">
                  {porcentagem(linha.voltasRapidas, linha.views) ?? "n<5"}
                </Badge>
              </TableCell>
              <TableCell>
                {porcentagem(linha.abandonoDeFormulario, linha.iniciouFormulario) ?? "n<5"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default function AdminSaudeNavegacao() {
  const [horas, setHoras] = useState<"1" | "6" | "24" | "168">("24");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["saude_navegacao", horas],
    queryFn: () =>
      carregarNavegacao(new Date(Date.now() - Number(horas) * 3_600_000).toISOString()),
    staleTime: 60_000,
  });

  const resumo = useMemo(() => resumirNavegacao(data ?? []), [data]);

  return (
    <PageShell title="Saúde da navegação" subtitle="Onde as pessoas se perdem nas telas internas.">
      <div className="max-w-7xl mx-auto px-6 md:px-12 py-6 space-y-6">
        <div className="flex items-center gap-3">
          <label htmlFor="periodo-navegacao" className="text-sm text-muted-foreground">
            Período
          </label>
          <Select value={horas} onValueChange={(valor) => setHoras(valor as typeof horas)}>
            <SelectTrigger id="periodo-navegacao" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIODOS.map((periodo) => (
                <SelectItem key={periodo.valor} value={periodo.valor}>
                  {periodo.rotulo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : isError ? (
          <Card>
            <CardHeader>
              <CardTitle>Não foi possível carregar</CardTitle>
              <CardDescription>A leitura de eventos falhou. Os números abaixo não são confiáveis.</CardDescription>
            </CardHeader>
            <CardContent>
              <button type="button" className="text-sm underline" onClick={() => void refetch()}>
                Tentar de novo
              </button>
            </CardContent>
          </Card>
        ) : resumo.totalViews === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Ainda sem dados</CardTitle>
              <CardDescription>
                Nenhuma navegação registrada neste período. A coleta só liga com a flag de analytics ativa.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Kpi titulo="Telas vistas" valor={String(resumo.totalViews)} detalhe="page_view no período" />
              <Kpi
                titulo="Rotas não encontradas"
                valor={porcentagem(resumo.total404, resumo.totalViews)}
                detalhe={`${resumo.total404} de ${resumo.totalViews} views`}
              />
              <Kpi
                titulo="Voltar rápido"
                valor={porcentagem(resumo.totalVoltasRapidas, resumo.totalViews)}
                detalhe="saiu da tela em menos de 5 s"
              />
              <Kpi
                titulo="Erros por rota"
                valor={String(resumo.totalErros)}
                detalhe="falhas de mutation atribuídas à rota"
              />
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Top 10 rotas problemáticas</CardTitle>
                <CardDescription>
                  Score = erros + 2×404 + voltas rápidas + abandonos de formulário.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <TabelaProblematicas linhas={resumo.problematicas} />
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </PageShell>
  );
}
