import { CheckCircle2, Clock, ListChecks, ListTodo } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageContainer } from "@/components/navigation/PageContainer";
import { PageShell } from "@/components/navigation";
import {
  useMyTaskScores,
  useTaskPenalties,
  useUserTaskStats,
} from "@/hooks/usePositions";
import { useAuth } from "@/hooks/useAuth";
import type { TaskScore } from "@/services/positionsService";
import { useMinhasTarefasPontuadas } from "@/hooks/useTarefasPontuadas";
import { PontosPorTarefa } from "@/components/tasks/PontosPorTarefa";

type AparenciaDeSelo = { rotulo: string; variante: "success" | "warning" | "danger" | "neutral" };

const STATUS_APARENCIA: Record<string, AparenciaDeSelo> = {
  pending: { rotulo: "Pendente", variante: "neutral" },
  on_time: { rotulo: "No prazo", variante: "success" },
  late: { rotulo: "Com atraso", variante: "warning" },
  rework: { rotulo: "Retrabalho", variante: "warning" },
  rejected: { rotulo: "Rejeitada", variante: "danger" },
};

function formatarPrazo(iso: string | null): string {
  if (!iso) return "Sem prazo";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
}

function CartaoDaTarefa({ tarefa }: { tarefa: TaskScore }) {
  const aparencia = STATUS_APARENCIA[tarefa.status] ?? STATUS_APARENCIA.pending;
  const atraso = tarefa.is_late && tarefa.late_hours ? `${tarefa.late_hours}h de atraso` : null;

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <CardTitle className="text-base">{tarefa.title}</CardTitle>
            <CardDescription className="flex items-start gap-1">
              <Clock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
              <span className="min-w-0">
                {formatarPrazo(tarefa.deadline_at)}
                {atraso ? ` · ${atraso}` : ""}
                {tarefa.rework_count > 0
                  ? ` · ${tarefa.rework_count} ${tarefa.rework_count === 1 ? "devolução" : "devoluções"}`
                  : ""}
              </span>
            </CardDescription>
          </div>
          <Badge variant={aparencia.variante}>{aparencia.rotulo}</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          {[
            tarefa.xp_earned > 0 ? `+${tarefa.xp_earned.toLocaleString("pt-BR")} XP` : null,
            tarefa.xp_penalty > 0 ? `-${tarefa.xp_penalty.toLocaleString("pt-BR")} XP` : null,
            tarefa.status !== "pending" && tarefa.coins_earned > 0
              ? `+${tarefa.coins_earned.toLocaleString("pt-BR")} moedas`
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        {tarefa.status !== "pending" && (
          <CheckCircle2 className="h-4 w-4 text-muted-foreground" aria-hidden />
        )}
      </CardContent>
    </Card>
  );
}

function SecaoPenalidades({ userId }: { userId?: string }) {
  const { data: penalidades = [] } = useTaskPenalties(userId);
  if (penalidades.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Penalidades ({penalidades.length})
      </h2>
      <Card>
        <CardContent className="divide-y p-0">
          {penalidades.map((penalidade) => (
            <div key={penalidade.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{penalidade.reason ?? penalidade.penalty_type}</p>
                <p
                  className="text-xs text-muted-foreground"
                  title={new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short" }).format(new Date(penalidade.created_at))}
                >
                  {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(new Date(penalidade.created_at))}
                  {penalidade.penalty_type ? ` · ${penalidade.penalty_type}` : ""}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-destructive">
                {penalidade.xp_deducted > 0 ? `-${penalidade.xp_deducted} XP` : ""}
                {penalidade.xp_deducted > 0 && penalidade.coins_deducted > 0 ? " · " : ""}
                {penalidade.coins_deducted > 0 ? `-${penalidade.coins_deducted} moedas` : ""}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </section>
  );
}

function Resumo({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <Card>
      <CardContent className="space-y-0.5 p-3">
        <p className="text-caption uppercase tracking-wide text-muted-foreground">{rotulo}</p>
        <p className="text-xl font-semibold tabular-nums">{valor}</p>
        {detalhe ? <p className="text-caption leading-tight text-muted-foreground">{detalhe}</p> : null}
      </CardContent>
    </Card>
  );
}

export default function MinhasTarefas() {
  const { user } = useAuth();
  const { data: tarefas = [], isLoading, isError, refetch } = useMyTaskScores();
  const { data: resumo } = useUserTaskStats(user?.id ?? "");
  const pontos = useMinhasTarefasPontuadas();
  const blocoDePontos = (
    <PontosPorTarefa
      itens={pontos.data ?? []}
      carregando={pontos.isLoading}
      erro={pontos.isError}
      aoTentarDeNovo={() => void pontos.refetch()}
    />
  );

  const pendentes = tarefas.filter((t) => t.status === "pending");
  const concluidas = tarefas.filter((t) => t.status !== "pending");
  const xpLiquido = (resumo?.total_xp_earned ?? 0) - (resumo?.total_xp_penalty ?? 0);

  const conteudo = isLoading ? (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-40 rounded-xl" />
        ))}
      </div>
    </div>
  ) : isError ? (
    <Card>
      <EmptyState
        variant="error"
        title="Não foi possível carregar suas tarefas"
        description="Tente de novo em alguns instantes."
        action={{ label: "Tentar novamente", onClick: () => void refetch() }}
      />
    </Card>
  ) : tarefas.length === 0 ? (
    blocoDePontos
  ) : (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Resumo rotulo="Pendentes" valor={String(resumo?.pending ?? pendentes.length)} detalhe="no sistema de origem" />
        <Resumo rotulo="No prazo" valor={String(resumo?.on_time ?? 0)} detalhe="entregues em dia" />
        <Resumo
          rotulo="Com atraso"
          valor={String(resumo?.late ?? 0)}
          detalhe={resumo?.rework ? `${resumo.rework} em retrabalho` : "entregues após o prazo"}
        />
        <Resumo rotulo="XP líquido" valor={String(xpLiquido)} detalhe={`${resumo?.total_xp_penalty ?? 0} XP perdidos`} />
      </div>

      {pendentes.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Pendentes ({pendentes.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {pendentes.map((tarefa) => (
              <CartaoDaTarefa key={tarefa.id} tarefa={tarefa} />
            ))}
          </div>
        </section>
      )}

      {blocoDePontos}

      <SecaoPenalidades userId={user?.id} />

      {concluidas.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Concluídas ({concluidas.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {concluidas.map((tarefa) => (
              <CartaoDaTarefa key={tarefa.id} tarefa={tarefa} />
            ))}
          </div>
        </section>
      )}
    </div>
  );

  return (
    <PageShell
      title="Minhas tarefas"
      subtitle="Pontos pelas tarefas concluídas nos sistemas de origem"
      icon={<ListChecks className="h-6 w-6" />}
    >
      <PageContainer largura="padrao">{conteudo}</PageContainer>
    </PageShell>
  );
}
