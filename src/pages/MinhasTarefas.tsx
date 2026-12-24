import { CheckCircle2, Clock, ListChecks, ListTodo } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageContainer } from "@/components/navigation/PageContainer";
import { PageShell } from "@/components/navigation";
import {
  useCompleteTaskScore,
  useMyTaskScores,
  useTaskPenalties,
  useUserTaskStats,
} from "@/hooks/usePositions";
import { useAuth } from "@/hooks/useAuth";
import type { TaskScore } from "@/services/positionsService";
import { useMinhasTarefasDoKit } from "@/hooks/useExternalTasksBloco";

type StatusConclusao = "on_time" | "late";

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
  const concluir = useCompleteTaskScore();
  const aparencia = STATUS_APARENCIA[tarefa.status] ?? STATUS_APARENCIA.pending;
  const pendente = tarefa.status === "pending";
  const atraso = tarefa.is_late && tarefa.late_hours ? `${tarefa.late_hours}h de atraso` : null;

  const entregar = (status: StatusConclusao) => concluir.mutate({ taskScoreId: tarefa.id, status });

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
        {pendente ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" disabled={concluir.isPending}>
                {concluir.isPending ? "Enviando…" : "Entregar tarefa"}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Como você entregou</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => entregar("on_time")}>Entreguei no prazo</DropdownMenuItem>
              <DropdownMenuItem onClick={() => entregar("late")}>Entreguei com atraso</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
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
  const kit = useMinhasTarefasDoKit();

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
  ) : tarefas.length === 0 && !kit.carregando && !kit.temTarefas ? (
    <Card>
      <EmptyState
        icon={ListTodo}
        title="Nenhuma tarefa atribuída"
        description="Quando um gestor atribuir uma tarefa com prazo ao seu cargo, ela aparece aqui para você entregar."
      />
    </Card>
  ) : (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Resumo rotulo="Pendentes" valor={String(resumo?.pending ?? pendentes.length)} detalhe="aguardando entrega" />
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
            Para entregar ({pendentes.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {pendentes.map((tarefa) => (
              <CartaoDaTarefa key={tarefa.id} tarefa={tarefa} />
            ))}
          </div>
        </section>
      )}

      {kit.bloco}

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
      subtitle="Tarefas do seu cargo com prazo, entrega e pontuação"
      icon={<ListChecks className="h-6 w-6" />}
    >
      <PageContainer largura="padrao">{conteudo}</PageContainer>
    </PageShell>
  );
}
