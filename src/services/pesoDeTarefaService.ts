import { supabase } from "@/integrations/supabase/client";

/**
 * E456 — peso por tarefa e por natureza do atraso.
 * Toda a regra vive no banco (migration 20261302120000); aqui só se lê e se pede.
 * Nada aqui desconta ponto: a perda nasce como simulação (vale_de_verdade = false).
 */

export type GrauDaNatureza = "G0" | "G1" | "G2a" | "G2b" | "G2c" | "G3" | "G4";

export interface PesoDaTarefa {
  id: string;
  sistema: string;
  tipo: string;
  rotulo: string;
  nota_data: number;
  nota_dinheiro: number;
  nota_cliente: number;
  nota_cascata: number;
  nota_irreversivel: number;
  conta_na_mae: boolean;
  ajuste_resposta_rapida: boolean;
  pontua_por: "pessoa" | "time";
  prazo_minutos: number | null;
  peso: number;
  valor_pontos: number;
  vigente_de: string;
  /** E456: codigo, cargo, dano usual e se a causa de fora e provavel (`listar_pesos_tarefa`). */
  codigo?: string | null;
  cargo?: string | null;
  dano_tipico?: number;
  causa_externa?: "nao" | "parcial" | "sim";
}

export interface AtrasoAClassificar {
  id: string;
  sistema: string;
  tipo: string;
  titulo: string;
  user_id: string;
  peso: number;
  valor_pontos: number;
  atraso_horas_uteis: number;
  fator_tempo: number;
  dano: number;
  grau_decidido: string | null;
  classificar_ate: string | null;
  perda_simulada: number;
}

export interface ContaDoAtraso {
  peso: number;
  tipo_sem_peso: boolean;
  valor_pontos: number;
  fator_tempo: number;
  fator_dano: number;
  fator_natureza: number;
  fator_circunstancia: number;
  perda_bruta: number;
  perda_aplicada: number;
  perda_cortada_pelo_teto: number;
}

export interface NovoPeso {
  sistema: string;
  tipo: string;
  rotulo: string;
  data: number;
  dinheiro: number;
  cliente: number;
  cascata: number;
  irreversivel: number;
  contaNaMae: boolean;
  respostaRapida: boolean;
  aceitaAntecipacao: boolean;
  pontuaPor: "pessoa" | "time";
  prazoMinutos: number | null;
}

export const GRAUS_DA_NATUREZA: { grau: GrauDaNatureza; rotulo: string; fator: string }[] = [
  { grau: "G0", rotulo: "Causa de fora", fator: "não conta contra ninguém" },
  { grau: "G1", rotulo: "Atraso simples", fator: "×1" },
  { grau: "G2a", rotulo: "Culposo leve", fator: "×1,5" },
  { grau: "G2b", rotulo: "Culposo", fator: "×1,5 a 2" },
  { grau: "G2c", rotulo: "Culposo grave", fator: "×2" },
  { grau: "G3", rotulo: "Reincidência", fator: "×2,5" },
  { grau: "G4", rotulo: "Doloso", fator: "×5" },
];

export const FAIXAS_DO_DANO: { valor: number; rotulo: string }[] = [
  { valor: 0, rotulo: "Nada" },
  { valor: 1, rotulo: "Consumiu a folga" },
  { valor: 2, rotulo: "Gerou custo" },
  { valor: 3, rotulo: "Estourou a data do cliente" },
  { valor: 4, rotulo: "Perdeu a venda" },
  { valor: 5, rotulo: "Entrega perdida" },
];

export const pesoDeTarefaService = {
  async listar(sistema?: string): Promise<PesoDaTarefa[]> {
    const { data, error } = await supabase.rpc("listar_pesos_tarefa", { p_sistema: sistema ?? null });
    if (error) throw error;
    return (data ?? []) as PesoDaTarefa[];
  },

  async cadastrar(peso: NovoPeso): Promise<PesoDaTarefa> {
    const { data, error } = await supabase.rpc("cadastrar_peso_tarefa", {
      p_sistema: peso.sistema.trim(),
      p_tipo: peso.tipo.trim(),
      p_rotulo: peso.rotulo.trim(),
      p_nota_data: peso.data,
      p_nota_dinheiro: peso.dinheiro,
      p_nota_cliente: peso.cliente,
      p_nota_cascata: peso.cascata,
      p_nota_irreversivel: peso.irreversivel,
      p_conta_na_mae: peso.contaNaMae,
      p_ajuste_resposta_rapida: peso.respostaRapida,
      p_aceita_bonus_antecipacao: peso.aceitaAntecipacao,
      p_pontua_por: peso.pontuaPor,
      p_prazo_minutos: peso.prazoMinutos,
    } as never);
    if (error) throw error;
    return data as unknown as PesoDaTarefa;
  },

  async atrasosPendentes(limite = 50): Promise<AtrasoAClassificar[]> {
    const { data, error } = await supabase.rpc("atrasos_a_classificar", { p_limite: limite });
    if (error) throw error;
    return (data ?? []) as AtrasoAClassificar[];
  },

  async classificar(atrasoId: string, grau: GrauDaNatureza, motivo?: string): Promise<Record<string, unknown>> {
    const { data, error } = await supabase.rpc("classificar_atraso_da_tarefa", {
      p_atraso_id: atrasoId,
      p_grau: grau,
      p_motivo: motivo?.trim() || null,
    });
    if (error) throw error;
    return (data ?? {}) as Record<string, unknown>;
  },

  async simular(entrada: {
    sistema: string;
    tipo: string;
    horasUteis: number;
    dano: number;
    grau: GrauDaNatureza;
    circunstancia: number;
    ganhoNoMes: number;
  }): Promise<ContaDoAtraso> {
    const { data, error } = await supabase.rpc("simular_atraso_da_tarefa", {
      p_sistema: entrada.sistema,
      p_tipo: entrada.tipo,
      p_horas_uteis: entrada.horasUteis,
      p_dano: entrada.dano,
      p_grau: entrada.grau,
      p_circunstancia: entrada.circunstancia,
      p_ganho_no_mes: entrada.ganhoNoMes,
    });
    if (error) throw error;
    return (data ?? {}) as unknown as ContaDoAtraso;
  },
};