import { useQuery } from "@tanstack/react-query";
import { tarefaPontuadaService } from "@/services/tarefaPontuadaService";

export function useMinhasTarefasPontuadas() {
  return useQuery({
    queryKey: ["tarefas-pontuadas", "minhas"],
    queryFn: () => tarefaPontuadaService.minhas(),
  });
}

export function useTarefasPontuadasDoTime() {
  return useQuery({
    queryKey: ["tarefas-pontuadas", "time"],
    queryFn: () => tarefaPontuadaService.doTime(),
  });
}
