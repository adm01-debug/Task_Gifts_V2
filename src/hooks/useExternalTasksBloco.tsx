import { Package } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { CartaoDoKit } from "@/components/tasks/TarefasDoKit";
import { useMinhasTarefasExternas } from "./useExternalTasks";
/**
 * Devolve o bloco pronto e `temTarefas` para a tela saber se a lista vazia de
 * tarefas do cargo e' de fato a tela vazia inteira.
 */
export function useMinhasTarefasDoKit() {
  const { data = [], isLoading, isError } = useMinhasTarefasExternas();
  const abertas = data.filter((t) => t.status === "pending");
  const fechadas = data.filter((t) => t.status !== "pending");

  const bloco = isLoading ? (
    <div className="grid gap-4 md:grid-cols-2">
      {[1, 2].map((i) => (
        <Skeleton key={i} className="h-32 rounded-xl" />
      ))}
    </div>
  ) : isError || data.length === 0 ? null : (
    <div className="space-y-6">
      {abertas.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            <Package className="h-4 w-4" aria-hidden />
            Tarefas de outros sistemas ({abertas.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {abertas.map((tarefa) => (
              <CartaoDoKit key={tarefa.id} tarefa={tarefa} />
            ))}
          </div>
        </section>
      )}

      {fechadas.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            De outros sistemas, já entregues ({fechadas.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {fechadas.map((tarefa) => (
              <CartaoDoKit key={tarefa.id} tarefa={tarefa} />
            ))}
          </div>
        </section>
      )}
    </div>
  );

  return { bloco, temTarefas: data.length > 0, carregando: isLoading };
}