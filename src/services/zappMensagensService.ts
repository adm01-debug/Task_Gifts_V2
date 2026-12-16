import { supabase } from "@/integrations/supabase/client";
import { invokeEdge } from "@/lib/requestId";

/**
 * Mensagens aos colaboradores saem pelo Zapp Web V2 (regra do dono, 14/12/2026).
 * O front nunca fala com o Zapp: chama a edge `zapp-mensagens`, que resolve o
 * destino e guarda o pedido em `zapp_mensagens`.
 */

export type CanalZapp = "contato" | "grupo";

export type StatusMensagemZapp =
  | "pendente"
  | "enviado"
  | "falhou"
  | "sem_destino"
  | "zapp_indisponivel";

/** Grupo de WhatsApp de trabalho: `group_key` e a chave do grupo no Zapp. */
export interface GrupoTrabalho {
  id: string;
  nome: string;
  group_key: string;
  jid: string;
  departamento_id: string | null;
  ativo: boolean;
  observacao: string | null;
  created_at: string;
  updated_at: string;
}

export interface MensagemZapp {
  id: string;
  canal: CanalZapp;
  destino: string;
  destino_nome: string | null;
  texto: string;
  grupo_id: string | null;
  usuario_id: string | null;
  departamento_id: string | null;
  solicitante_id: string | null;
  notificacao_id: string | null;
  status: StatusMensagemZapp;
  erro: string | null;
  id_externo: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResultadoEnvioZapp {
  status: StatusMensagemZapp;
  mensagemId: string | null;
  destino: string | null;
  erro: string | null;
  /** `true` quando o aviso individual saiu pelo grupo do departamento. */
  viaGrupo?: boolean;
}

export interface DiagnosticoZapp {
  ok: boolean;
  conexao: string;
  motivo?: string;
  provedor?: string;
  projeto?: string;
  colaboradores?: number;
  grupos?: number;
  aviso?: string | null;
}

export interface ResultadoGrupoZapp {
  ok: boolean;
  id: string | null;
  erro: string | null;
}

export interface ColaboradorComTelefone {
  id: string;
  display_name: string | null;
  email: string | null;
  phone: string | null;
}

/**
 * Colaborador como a administracao precisa ver na tela de mensagens: com o
 * departamento e o grupo de trabalho que recebe o aviso quando nao ha telefone.
 * Vem da RPC `zapp_colaboradores_do_departamento`, que ja aplica o opt-out.
 */
export interface ColaboradorDoDepartamento {
  usuario_id: string;
  nome: string | null;
  email: string | null;
  telefone: string | null;
  departamento: string | null;
  departamento_id: string | null;
  grupo: string | null;
  /** `true` quando o colaborador vem do Departamento Pessoal e ainda nao tem conta. */
  sem_conta: boolean;
}

// As tabelas do Zapp nascem nesta PR: o types.ts gerado ainda nao as conhece,
// entao o cliente e tipado frouxo aqui e a conversao segue os tipos acima.
type ClienteGenerico = {
  from: (tabela: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
  rpc: (funcao: string, args?: Record<string, unknown>) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
};

const banco = supabase as unknown as ClienteGenerico;

export const zappMensagensService = {
  async listarMensagens(limite = 50): Promise<MensagemZapp[]> {
    const { data, error } = await banco
      .from("zapp_mensagens")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limite);
    if (error) throw error;
    return (data ?? []) as MensagemZapp[];
  },

  async listarGrupos(): Promise<GrupoTrabalho[]> {
    const { data, error } = await banco
      .from("zapp_grupos_trabalho")
      .select("*")
      .order("nome");
    if (error) throw error;
    return (data ?? []) as GrupoTrabalho[];
  },

  /**
   * Grupo vive no Zapp (`external_groups`): a edge grava la primeiro e so entao
   * espelha aqui, para a tela nunca mostrar um grupo que o envio desconhece.
   */
  async salvarGrupo(
    grupo: Pick<GrupoTrabalho, "nome" | "group_key" | "jid" | "departamento_id" | "ativo"> & {
      id?: string;
      observacao?: string | null;
    },
  ): Promise<ResultadoGrupoZapp> {
    const { data, error } = await invokeEdge<ResultadoGrupoZapp>("zapp-mensagens", {
      body: {
        acao: "grupo_salvar",
        grupo_id: grupo.id ?? null,
        nome: grupo.nome,
        group_key: grupo.group_key,
        jid: grupo.jid,
        departamento_id: grupo.departamento_id,
        ativo: grupo.ativo,
        observacao: grupo.observacao ?? null,
      },
    });
    if (error) throw error;
    return data as ResultadoGrupoZapp;
  },

  async excluirGrupo(id: string): Promise<void> {
    const { data, error } = await invokeEdge<ResultadoGrupoZapp>("zapp-mensagens", {
      body: { acao: "grupo_excluir", grupo_id: id },
    });
    if (error) throw error;
    if (!data?.ok) throw new Error(data?.erro ?? "Nao foi possivel excluir o grupo.");
  },

  /** Colaboradores com telefone: sao os unicos que conseguem receber hoje. */
  async listarColaboradores(): Promise<ColaboradorComTelefone[]> {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, email, phone")
      .order("display_name");
    if (error) throw error;
    return (data ?? []) as ColaboradorComTelefone[];
  },

  /**
   * Lista da tela de mensagens: telefone, departamento e grupo que recebe o
   * aviso. A RPC respeita o opt-out e so responde para administracao; nesse
   * caso (sem permissao) a tela cai na lista simples de `profiles`.
   */
  async listarColaboradoresDoDepartamento(): Promise<ColaboradorDoDepartamento[] | null> {
    const { data, error } = await banco.rpc("zapp_colaboradores_do_departamento");
    if (error) return null;
    return (data ?? []) as ColaboradorDoDepartamento[];
  },

  /** O colaborador logado pediu para nao receber o aviso no grupo? */
  async meuOptOutDoGrupo(): Promise<boolean> {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return false;
    const { data: linha, error: erroLinha } = await banco
      .from("colaborador_grupo_suprimento")
      .select("usuario_id")
      .eq("usuario_id", data.user.id)
      .maybeSingle();
    if (erroLinha) throw erroLinha;
    return Boolean(linha);
  },

  /** Liga/desliga o aviso no grupo do departamento para o colaborador logado. */
  async definirOptOutDoGrupo(suprimir: boolean): Promise<void> {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    if (!data.user) throw new Error("Entre na sua conta para mudar o aviso.");
    if (suprimir) {
      const { error: erroInsert } = await banco
        .from("colaborador_grupo_suprimento")
        .insert({ usuario_id: data.user.id, motivo: "pedido do colaborador" });
      // Repetir o pedido nao e' erro: a linha ja existe = ja esta fora.
      if (erroInsert && erroInsert.code !== "23505") throw erroInsert;
      return;
    }
    const { error: erroDelete } = await banco
      .from("colaborador_grupo_suprimento")
      .delete()
      .eq("usuario_id", data.user.id);
    if (erroDelete) throw erroDelete;
  },

  async enviarParaColaborador(
    usuarioId: string,
    texto: string,
  ): Promise<ResultadoEnvioZapp> {
    const { data, error } = await invokeEdge<ResultadoEnvioZapp>("zapp-mensagens", {
      body: { acao: "enviar", canal: "contato", usuario_id: usuarioId, texto },
    });
    if (error) throw error;
    return data as ResultadoEnvioZapp;
  },

  /**
   * Colaborador cadastrado sem conta no Task Gifts (vem do Departamento
   * Pessoal). O aviso vai ao telefone dele; sem telefone, ao grupo do
   * departamento.
   */
  async enviarParaSemConta(
    colaboradorId: string,
    texto: string,
  ): Promise<ResultadoEnvioZapp> {
    const { data, error } = await invokeEdge<ResultadoEnvioZapp>("zapp-mensagens", {
      body: { acao: "enviar", canal: "contato", sem_conta_id: colaboradorId, texto },
    });
    if (error) throw error;
    return data as ResultadoEnvioZapp;
  },

  async enviarParaGrupo(grupoId: string, texto: string): Promise<ResultadoEnvioZapp> {
    const { data, error } = await invokeEdge<ResultadoEnvioZapp>("zapp-mensagens", {
      body: { acao: "enviar", canal: "grupo", grupo_id: grupoId, texto },
    });
    if (error) throw error;
    return data as ResultadoEnvioZapp;
  },

  async diagnosticar(): Promise<DiagnosticoZapp> {
    const { data, error } = await invokeEdge<DiagnosticoZapp>("zapp-mensagens", {
      body: { acao: "diagnosticar" },
    });
    if (error) throw error;
    return data as DiagnosticoZapp;
  },
};