import { supabase } from "@/integrations/supabase/client";

/**
 * Tarefas que chegam de fora (kit `promo-tarefas`) e aparecem na tela
 * "Minhas tarefas" junto com as do cargo.
 *
 * Do lado do banco quem responde e' `aplicar_evento_tarefa` (o kit e' dono da
 * regra e da pontuacao); este servico so' le a lista e dispara a conclusao, e
 * nem a leitura nem a conclusao aceitam valor de XP vindo do cliente.
 */
export interface ExternalTask {
  id: string;
  external_system: string;
  tarefa_dono_id: string | null;
  title: string;
  status: string;
  deadline_at: string | null;
  completed_at: string | null;
  xp_reward: number;
  coin_reward: number;
  atraso_horas_uteis: number | null;
  is_late: boolean;
}

export interface ConclusaoExterna {
  aplicado: boolean;
  motivo: string;
  pontuou?: boolean;
  xp_earned?: number;
  coins_earned?: number;
  early_bonus?: number;
  xp_penalty?: number;
  is_late?: boolean;
  already?: boolean;
  sem_responsavel?: boolean;
  aviso?: string;
}

export const externalTaskService = {
  async getMinhasTarefasExternas(): Promise<ExternalTask[]> {
    const { data, error } = await supabase.rpc("minhas_tarefas_externas");
    if (error) throw error;
    return (data ?? []) as ExternalTask[];
  },

  /**
   * A conclusao nunca vai direto pelo `complete_external_task`: aquele caminho
   * antigo paga o `xp_reward` da linha sem conferir o catalogo da economia e
   * sem a trava de reentrega. O caminho vivo e' o evento do dono da tarefa.
   */
  async concluirTarefaExterna(tarefa: ExternalTask): Promise<ConclusaoExterna> {
    if (!tarefa.tarefa_dono_id) {
      throw new Error("Esta tarefa não veio do kit de tarefas e não pode ser entregue por aqui.");
    }

    const { data, error } = await supabase.functions.invoke("tarefa-eventos", {
      body: {
        tipo: "tarefa.concluida",
        origem: "promo-gifts",
        ocorrido_em: new Date().toISOString(),
        ids: { tarefa_dono_id: tarefa.tarefa_dono_id },
        dados: { concluida_em: new Date().toISOString(), sistema_dono: tarefa.external_system },
      },
    });

    if (error) throw error;
    const efeito = (data ?? {}) as ConclusaoExterna;
    if (!efeito.aplicado) {
      throw new Error(efeito.aviso ?? "O servidor recusou a entrega desta tarefa.");
    }
    return efeito;
  },
};