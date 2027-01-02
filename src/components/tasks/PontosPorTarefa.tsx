import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Trophy } from "lucide-react";
import type { TarefaPontuada } from "@/services/tarefaPontuadaService";

const MOTIVOS: Record<string, string> = {
  sem_responsavel: "Colaborador sem vínculo",
  sem_regra: "Sem regra de pontuação",
  fora_do_limite: "Acima do limite de pontos",
  origem_propria: "Não pontua aqui",
};

function selo(item: TarefaPontuada) {
  if (item.estornada) return <Badge variant="warning">Estornado</Badge>;
  if (item.resultado === "pontuado") return <Badge variant="success">Pontuado</Badge>;
  return <Badge variant="neutral">{MOTIVOS[item.motivo ?? ""] ?? "Não pontuado"}</Badge>;
}

interface PontosPorTarefaProps {
  itens: TarefaPontuada[];
  carregando: boolean;
  erro: boolean;
  aoTentarDeNovo: () => void;
  nomeDaPessoa?: (userId: string | null | undefined) => string;
}

export function PontosPorTarefa({ itens, carregando, erro, aoTentarDeNovo, nomeDaPessoa }: PontosPorTarefaProps) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Pontos por tarefa concluída
      </h2>
      {carregando ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : erro ? (
        <Card>
          <EmptyState
            variant="error"
            title="Não foi possível carregar os pontos"
            description="Tente de novo em alguns instantes."
            action={{ label: "Tentar novamente", onClick: aoTentarDeNovo }}
            compact
          />
        </Card>
      ) : itens.length === 0 ? (
        <Card>
          <EmptyState
            icon={Trophy}
            title="Nenhuma tarefa pontuada ainda"
            description="Quando uma tarefa for concluída no sistema de origem, os pontos aparecem aqui."
            compact
          />
        </Card>
      ) : (
        <Card>
          <CardContent className="divide-y p-0">
            {itens.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {nomeDaPessoa ? `${nomeDaPessoa(item.user_id)} · ` : ""}
                    {item.origem}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(
                      new Date(item.concluida_em),
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {item.resultado === "pontuado" && (
                    <span className={item.estornada ? "text-sm line-through text-muted-foreground" : "text-sm font-semibold"}>
                      +{item.xp.toLocaleString("pt-BR")} XP · +{item.coins.toLocaleString("pt-BR")} moedas
                    </span>
                  )}
                  {selo(item)}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </section>
  );
}
