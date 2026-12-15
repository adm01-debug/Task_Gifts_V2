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

// As tabelas do Zapp nascem nesta PR: o types.ts gerado ainda nao as conhece,
// entao o cliente e tipado frouxo aqui e a conversao segue os tipos acima.
type ClienteGenerico = {
  from: (tabela: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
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