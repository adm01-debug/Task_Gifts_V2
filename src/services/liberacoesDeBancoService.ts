import { supabase } from "@/integrations/supabase/client";

export const TAMANHO_PAGINA_LIBERACOES = 50;

export interface LiberacaoDeBanco {
  id: string;
  pr_numero: number;
  commit_sha: string;
  ambiente: "producao" | "homologacao" | "local";
  motivo: string;
  evidencia: string;
  autor: string;
  criado_em: string;
}

/**
 * Trilha permanente de liberações de banco.
 *
 * Antes, a prova de quem liberou um DDL em produção era a descrição de um status
 * de commit: sumia da tela depois do merge e não dava para consultar por autor,
 * período nem motivo. Agora cada liberação fica registrada aqui.
 */
export const liberacoesDeBancoService = {
  async listar(antesDe?: string): Promise<LiberacaoDeBanco[]> {
    let consulta = supabase
      .from("liberacoes_de_banco")
      .select("id, pr_numero, commit_sha, ambiente, motivo, evidencia, autor, criado_em")
      .order("criado_em", { ascending: false })
      .limit(TAMANHO_PAGINA_LIBERACOES);

    if (antesDe) consulta = consulta.lt("criado_em", antesDe);

    const { data, error } = await consulta;
    if (error) throw error;
    return (data ?? []) as LiberacaoDeBanco[];
  },

  async registrar(
    prNumero: number,
    commitSha: string,
    motivo: string,
    evidencia: string,
  ): Promise<string | null> {
    const { data, error } = await supabase.rpc("registrar_liberacao_de_banco", {
      p_pr_numero: prNumero,
      p_commit_sha: commitSha,
      p_motivo: motivo,
      p_evidencia: evidencia,
    });
    if (error) throw error;
    return (data as string | null) ?? null;
  },
};