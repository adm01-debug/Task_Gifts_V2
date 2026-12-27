import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Route } from "lucide-react";
import { MINIMO_PARA_FUNIL, type Fluxo, type ResumoDeFluxo } from "@/services/flowService";
import { useFlowFunnel } from "@/hooks/useFlowFunnel";

const ROTULO_DO_FLUXO: Record<Fluxo, string> = {
  resgate: "Resgate de recompensa",
  ponto: "Registro de ponto",
  kudos: "Envio de kudos",
  trilha_modulo: "Módulo de trilha",
  missao_criar: "Criação de missão",
};

const PERIODOS = [7, 30, 90] as const;

function percentual(valor: number | null): string {
  return valor === null ? "—" : `${valor}%`;
}

function duracao(segundos: number | null): string {
  if (segundos === null) return "—";
  if (segundos < 60) return `${segundos}s`;
  const minutos = Math.floor(segundos / 60);
  return `${minutos}min ${segundos % 60}s`;
}

/**
 * Painel do funil de fluxos (etapa 199). Sem evento no período o card explica
 * o vazio; com menos de `MINIMO_PARA_FUNIL` inícios mostra "amostra
 * insuficiente" em vez de uma porcentagem inventada.
 */
export function FlowFunnelCard() {
  const [dias, setDias] = useState<number>(30);
  const { data, isLoading, isError, refetch, isFetching } = useFlowFunnel(dias);

  const iniciados = (data ?? []).reduce((soma, linha) => soma + linha.iniciados, 0);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <Route className="h-5 w-5 text-primary" />
            Funil de fluxos
          </CardTitle>
          <CardDescription>
            Conclusão, erro e tempo mediano de cada percurso instrumentado.
          </CardDescription>
        </div>
        <Select value={String(dias)} onValueChange={(valor) => setDias(Number(valor))}>
          <SelectTrigger className="w-44 shrink-0" aria-label="Período do funil">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIODOS.map((opcao) => (
              <SelectItem key={opcao} value={String(opcao)}>
                Últimos {opcao} dias
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-2/3" />
          </div>
        ) : isError ? (
          <EmptyState
            variant="error"
            title="Não foi possível carregar o funil"
            description="A leitura de ux_flow_events falhou. Tente novamente."
            action={{ label: isFetching ? "Carregando…" : "Tentar novamente", onClick: () => void refetch() }}
            compact
          />
        ) : iniciados === 0 ? (
          <EmptyState
            variant="no-data"
            title="Nenhum percurso registrado no período"
            description={`Os fluxos começam a aparecer aqui assim que alguém usa resgate, ponto, kudos, trilha ou criação de missão. O funil só calcula taxas a partir de ${MINIMO_PARA_FUNIL} inícios por fluxo.`}
            compact
          />
        ) : (
          <div className="space-y-3">
            {isFetching && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
                <Spinner className="h-3 w-3" />
                Atualizando…
              </p>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fluxo</TableHead>
                  <TableHead className="text-right">Inícios</TableHead>
                  <TableHead className="text-right">Conclusão</TableHead>
                  <TableHead className="text-right">Erro</TableHead>
                  <TableHead className="text-right">Tempo mediano</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data ?? []).map((linha) => (
                  <TableRow key={linha.fluxo}>
                    <TableCell className="font-medium">{ROTULO_DO_FLUXO[linha.fluxo]}</TableCell>
                    <TableCell className="text-right tabular-nums">{linha.iniciados}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {linha.iniciados > 0 && linha.iniciados < MINIMO_PARA_FUNIL ? (
                        <span className="text-xs text-muted-foreground">amostra insuficiente</span>
                      ) : (
                        percentual(linha.conclusao)
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{percentual(linha.taxaDeErro)}</TableCell>
                    <TableCell className="text-right tabular-nums">{duracao(linha.medianaSegundos)}</TableCell>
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

export default FlowFunnelCard;
