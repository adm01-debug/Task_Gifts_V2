import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AlertTriangle, History, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SkeletonList } from "@/components/ui/skeleton";
import { moodEmojis } from "@/components/checkins/CheckinCard";
import { useCheckinHistory } from "@/hooks/useCheckins";
import { EmptyState } from "@/components/ui/empty-state";

const nomesDeHumor = ["Muito mal", "Mal", "Neutro", "Bem", "Muito bem"];

interface CheckinHistoryPanelProps {
  employeeId: string;
  /** Check-in aberto no diálogo: ele não entra na lista de anteriores. */
  excludeId?: string;
  limit?: number;
}

/** Histórico dos 1:1 concluídos com o colaborador, dentro do detalhe do check-in. */
export function CheckinHistoryPanel({ employeeId, excludeId, limit = 5 }: CheckinHistoryPanelProps) {
  const { history, isLoading, isError, refetch } = useCheckinHistory(employeeId, limit);
  const anteriores = history.filter((c) => c.id !== excludeId);

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-medium leading-none flex items-center gap-2">
          <History className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          Histórico de 1:1
        </p>
        <p className="text-xs text-muted-foreground mt-1">Check-ins concluídos com este colaborador.</p>
      </div>

      {isError ? (
        <div className="text-sm text-muted-foreground">
          <p className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-destructive" aria-hidden="true" />Não foi possível carregar o histórico.</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={refetch}>
            <RefreshCw className="h-4 w-4 mr-2" />Tentar novamente
          </Button>
        </div>
      ) : isLoading ? (
        <div aria-busy="true" aria-label="Carregando histórico de 1:1">
          <SkeletonList items={2} />
        </div>
      ) : anteriores.length === 0 ? (
        <EmptyState
          compact className="min-h-0 py-3"
          title="Nenhum check-in concluído com este colaborador ainda"
          description="Ao concluir um 1:1, ele entra neste histórico."
        />
      ) : (
        <ul className="space-y-2">
          {anteriores.map((c) => (
            <li key={c.id} className="rounded-md border px-3 py-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm">{format(new Date(c.completed_at ?? c.scheduled_at), "dd MMM yyyy", { locale: ptBR })}</span>
                {c.mood_rating ? (
                  <span className="text-lg" aria-label={`Humor: ${nomesDeHumor[c.mood_rating - 1] ?? c.mood_rating}`}>
                    {moodEmojis[c.mood_rating - 1]}
                  </span>
                ) : null}
              </div>
              {c.notes ? <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{c.notes}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
