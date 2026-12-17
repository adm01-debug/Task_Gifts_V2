import { CheckCircle2, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ExternalTask } from "@/services/externalTaskService";
import { useConcluirTarefaExterna } from "@/hooks/useExternalTasks";

const APARENCIA: Record<string, { rotulo: string; classe: string }> = {
  pending: { rotulo: "Pendente", classe: "bg-muted text-muted-foreground" },
  done: { rotulo: "Entregue", classe: "bg-success/10 text-success" },
  on_time: { rotulo: "No prazo", classe: "bg-success/10 text-success" },
  late: { rotulo: "Com atraso", classe: "bg-warning/10 text-warning-strong" },
  cancelled: { rotulo: "Cancelada", classe: "bg-destructive/10 text-destructive" },
};

function formatarPrazo(iso: string | null): string {
  if (!iso) return "Sem prazo";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
}

export function CartaoDoKit({ tarefa }: { tarefa: ExternalTask }) {
  const entregar = useConcluirTarefaExterna();
  const aparencia = APARENCIA[tarefa.status] ?? APARENCIA.pending;
  const pendente = tarefa.status === "pending";
  const atraso = tarefa.is_late && tarefa.atraso_horas_uteis ? `${tarefa.atraso_horas_uteis}h de atraso` : null;

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <CardTitle className="text-base">{tarefa.title}</CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden />
              {formatarPrazo(tarefa.deadline_at)}
              {atraso ? ` · ${atraso}` : ""}
              {tarefa.external_system ? ` · ${tarefa.external_system}` : ""}
            </CardDescription>
          </div>
          <Badge className={aparencia.classe}>{aparencia.rotulo}</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          {tarefa.xp_reward > 0 ? `+${tarefa.xp_reward} XP` : ""}
          {tarefa.xp_reward > 0 && tarefa.coin_reward > 0 ? " · " : ""}
          {tarefa.coin_reward > 0 ? `+${tarefa.coin_reward} moedas` : ""}
        </span>
        {pendente && (
          <Button size="sm" onClick={() => entregar.mutate(tarefa)} disabled={entregar.isPending}>
            <CheckCircle2 className="mr-1 h-4 w-4" aria-hidden />
            {entregar.isPending ? "Entregando..." : "Entregar"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
