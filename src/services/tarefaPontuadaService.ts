import { supabase } from "@/integrations/supabase/client";

/**
 * Pontos por tarefa concluída em outro sistema (E289).
 *
 * O Task Gifts só mostra e soma: a tarefa é criada, guardada e concluída no
 * sistema dono. Por isso aqui só há leitura.
 */
export interface TarefaPontuada {
  id: string;
  origem: string;
  tarefa_id: string;
  user_id?: string | null;
  concluida_em: string;
  xp: number;
  coins: number;
  resultado: string;
  motivo: string | null;
  estornada: boolean;
}

export const tarefaPontuadaService = {
  async minhas(): Promise<TarefaPontuada[]> {
    const { data, error } = await supabase.rpc("minhas_tarefas_pontuadas");
    if (error) throw error;
    return (data ?? []) as TarefaPontuada[];
  },

  async doTime(): Promise<TarefaPontuada[]> {
    const { data, error } = await supabase.rpc("tarefas_pontuadas_do_time");
    if (error) throw error;
    return (data ?? []) as TarefaPontuada[];
  },
};
