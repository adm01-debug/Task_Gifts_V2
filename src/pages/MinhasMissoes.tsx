import { ArrowRight, CheckCircle2, Circle, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageContainer } from "@/components/navigation/PageContainer";
import { PageShell } from "@/components/navigation";
import { cn } from "@/lib/utils";
import {
  useCompleteQuest,
  useMyAssignments,
  useQuest,
  useQuestSteps,
  useUpdateQuestProgress,
} from "@/hooks/useQuests";
import { useDestaqueDaUrl, useRealceDeNotificacao } from "@/hooks/useDestaqueDeNotificacao";
import type { QuestAssignment } from "@/services/questsService";

function CartaoDaMissao({ atribuicao }: { atribuicao: QuestAssignment }) {
  const { data: quest } = useQuest(atribuicao.quest_id);
  const { data: etapas = [] } = useQuestSteps(atribuicao.quest_id);
  const avancar = useUpdateQuestProgress();
  const concluir = useCompleteQuest();

  const total = etapas.length;
  const concluida = !!atribuicao.completed_at;
  const feitas = concluida ? total : Math.min(atribuicao.current_step, total);
  const naUltimaEtapa = total > 0 && atribuicao.current_step >= total - 1;
  const { realcado, atributos } = useRealceDeNotificacao("quest", atribuicao.quest_id);

  return (
    <Card
      {...atributos}
      className={cn("glass-card", realcado && "ring-2 ring-primary ring-offset-2 ring-offset-background")}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="text-xl" aria-hidden>
              {quest?.icon ?? "📚"}
            </span>
            <div className="min-w-0 flex-1 space-y-1 break-words">
              <CardTitle className="text-base">{quest?.title ?? "Missão indisponível"}</CardTitle>
              <CardDescription>
                {quest?.description ?? "Esta missão saiu do ar — fale com quem a atribuiu."}
              </CardDescription>
            </div>
          </div>
          {concluida ? (
            <Badge variant="success" className="shrink-0">Concluída</Badge>
          ) : (
            <Badge variant="outline" className="shrink-0">
              +{quest?.xp_reward ?? 0} XP
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>
              {concluida
                ? "Missão finalizada"
                : `Etapa ${Math.min(atribuicao.current_step + 1, total || 1)} de ${total || 1}`}
            </span>
            <span>{Math.round((feitas / (total || 1)) * 100)}%</span>
          </div>
          <Progress
            aria-label="Progresso da missão"
            value={(feitas / (total || 1)) * 100}
            className="h-2"
          />
        </div>

        {!concluida && total > 0 && (
          <ol className="space-y-1">
            {etapas.map((etapa, indice) => {
              const feita = concluida || indice < atribuicao.current_step;
              const atual = !concluida && indice === atribuicao.current_step;
              return (
                <li key={etapa.id} className="flex items-start gap-2 text-sm">
                  {feita ? (
                    <CheckCircle2
                      aria-hidden
                      className="mt-0.5 h-4 w-4 shrink-0 text-success"
                    />
                  ) : (
                    <Circle
                      aria-hidden
                      className={cn(
                        "mt-0.5 h-4 w-4 shrink-0",
                        atual ? "text-primary" : "text-muted-foreground",
                      )}
                    />
                  )}
                  <span className={cn(feita && "line-through text-muted-foreground", atual && "font-medium text-foreground")}>
                    {etapa.title}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        {!concluida && total > 0 && (
          naUltimaEtapa ? (
            <Button
              className="w-full gap-2"
              onClick={() => concluir.mutate(atribuicao.id)}
              disabled={concluir.isPending}
            >
              <Target className="h-4 w-4" aria-hidden />
              {concluir.isPending ? "Concluindo…" : "Concluir missão"}
            </Button>
          ) : (
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() =>
                avancar.mutate({
                  assignmentId: atribuicao.id,
                  currentStep: atribuicao.current_step + 1,
                })
              }
              disabled={avancar.isPending}
            >
              {avancar.isPending ? "Salvando…" : "Concluir esta etapa"}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          )
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Lado do colaborador das quests: `useMyAssignments`, `useUpdateQuestProgress` e
 * `useCompleteQuest` estavam prontos (inclusive o crédito de XP pela RPC
 * `complete_quest_assignment`) e nenhuma tela os chamava, então a missão
 * atribuída pelo gestor nunca aparecia nem podia ser concluída.
 */
export default function MinhasMissoes() {
  const { data, isLoading, isFetching, isError, refetch } = useMyAssignments();
  const atribuicoes = data ?? [];
  useDestaqueDaUrl(!data || isFetching);
  const pendentes = atribuicoes.filter((a) => !a.completed_at);
  const concluidas = atribuicoes.filter((a) => a.completed_at);

  const conteudo = isLoading ? (
    <div className="grid gap-4 md:grid-cols-2">
      {[1, 2].map((i) => (
        <Skeleton key={i} className="h-48 rounded-xl" />
      ))}
    </div>
  ) : isError ? (
    <Card>
      <EmptyState
        variant="error"
        title="Não foi possível carregar suas missões"
        description="Tente de novo em alguns instantes."
        action={{ label: "Tentar novamente", onClick: () => void refetch() }}
      />
    </Card>
  ) : atribuicoes.length === 0 ? (
    <Card>
      <EmptyState
        icon={Target}
        title="Nenhuma missão atribuída"
        description="Quando um gestor atribuir uma missão a você, ela aparece aqui com as etapas."
      />
    </Card>
  ) : (
    <div className="space-y-6">
      {pendentes.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Em andamento ({pendentes.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {pendentes.map((atribuicao) => (
              <CartaoDaMissao key={atribuicao.id} atribuicao={atribuicao} />
            ))}
          </div>
        </section>
      )}

      {concluidas.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Concluídas ({concluidas.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {concluidas.map((atribuicao) => (
              <CartaoDaMissao key={atribuicao.id} atribuicao={atribuicao} />
            ))}
          </div>
        </section>
      )}
    </div>
  );

  return (
    <PageShell
      title="Minhas missões"
      subtitle="Missões que o gestor atribuiu a você"
      icon={<Target className="h-6 w-6" />}
    >
      <PageContainer largura="padrao">{conteudo}</PageContainer>
    </PageShell>
  );
}
