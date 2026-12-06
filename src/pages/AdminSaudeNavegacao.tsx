import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{titulo}</CardDescription>
        <CardTitle className="text-2xl">
          {valor ?? <span className="text-base font-medium text-muted-foreground">dados insuficientes</span>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">{detalhe}</p>
      </CardContent>
    </Card>
  );
}

function TabelaProblematicas({ linhas }: { linhas: LinhaDeNavegacao[] }) {
  if (linhas.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma rota com problema no período.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Top 10 rotas problematicas</caption>
        <thead>
          <tr className="border-b border-border/60 text-left text-xs text-muted-foreground">
            <th className="py-2 pr-3">Rota</th>
            <th className="py-2 pr-3">Views</th>
            <th className="py-2 pr-3">404</th>
            <th className="py-2 pr-3">Voltar rápido</th>
            <th className="py-2">Abandono de form.</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha) => (
            <tr key={linha.rota} className="border-b border-border/30">
              <td className="py-2 pr-3">
                <code className="text-xs">{linha.rota}</code>
              </td>
              <td className="py-2 pr-3">{linha.views}</td>
              <td className="py-2 pr-3">{linha.naoEncontradas}</td>
              <td className="py-2 pr-3">
                <Badge variant="secondary">
                  {porcentagem(linha.voltasRapidas, linha.views) ?? "n<5"}
                </Badge>
              </td>
              <td className="py-2">
                {porcentagem(linha.abandonoDeFormulario, linha.iniciouFormulario) ?? "n<5"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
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
