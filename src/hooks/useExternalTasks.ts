import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { showErrorToast } from "@/lib/errorMessages";
import { externalTaskService, type ExternalTask } from "@/services/externalTaskService";

const CHAVE = ["external-tasks", "minhas"];

export function useMinhasTarefasExternas() {
  return useQuery({
    queryKey: CHAVE,
    queryFn: () => externalTaskService.getMinhasTarefasExternas(),
  });
}

export function useConcluirTarefaExterna() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (tarefa: ExternalTask) => externalTaskService.concluirTarefaExterna(tarefa),
    onSuccess: (efeito) => {
      void queryClient.invalidateQueries({ queryKey: CHAVE });
      void queryClient.invalidateQueries({ queryKey: ["profiles"] });
      if ((efeito.xp_earned ?? 0) > 0) {
        toast.success(`Tarefa entregue! +${efeito.xp_earned} XP e +${efeito.coins_earned ?? 0} moedas`);
      } else {
        toast.success("Tarefa entregue.");
      }
    },
    onError: (error: Error) => {
      showErrorToast(error, "entregar tarefa do kit");
    },
  });
}