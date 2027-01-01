import { supabase } from "@/integrations/supabase/client";

/**
 * Chave que o Promo 360 usa para ler a porta `indicadores-360` (E338).
 * O segredo nunca volta do banco: a tela só mostra o cadastro.
 */
export interface ChaveIndicadores360Resumo {
  id: string;
  nome: string;
  empresa_id: string | null;
  ativo: boolean;
  expira_em: string | null;
  criado_em: string;
  ultimo_acesso_em: string | null;
  revogada_em: string | null;
}

/** 32 caracteres é o piso que o banco aceita. */
export const TAMANHO_MINIMO_CHAVE = 32;

/** Sorteia o segredo no navegador — nunca trafega pronto para o servidor. */
export function gerarChaveIndicadores360(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function listarChavesIndicadores360(): Promise<ChaveIndicadores360Resumo[]> {
  const { data, error } = await supabase.rpc("indicadores_360_listar_chaves");
  if (error) throw error;
  return (data as ChaveIndicadores360Resumo[] | null) || [];
}

export async function cadastrarChaveIndicadores360(input: {
  nome: string;
  chave: string;
  empresaId?: string | null;
  expiraEm?: string | null;
}): Promise<string> {
  const { data, error } = await supabase.rpc("indicadores_360_cadastrar_chave", {
    p_nome: input.nome.trim(),
    p_chave: input.chave,
    p_empresa_id: input.empresaId?.trim() ?? undefined,
    p_expira_em: input.expiraEm ?? undefined,
  });
  if (error) throw error;
  return String(data);
}

export async function definirChaveIndicadores360Ativa(id: string, ativo: boolean): Promise<void> {
  const { error } = await supabase.rpc("indicadores_360_definir_chave_ativa", { p_id: id, p_ativo: ativo });
  if (error) throw error;
}

export async function revogarChaveIndicadores360(id: string): Promise<void> {
  const { error } = await supabase.rpc("indicadores_360_revogar_chave", { p_id: id });
  if (error) throw error;
}

/** Revogada não volta: a tela mostra o fato e só oferece gerar outra. */
export function chaveRevogada(chave: ChaveIndicadores360Resumo): boolean {
  return chave.revogada_em !== null;
}

/** Verdadeiro quando a chave já venceu — a porta recusa a partir daí. */
export function chaveVencida(chave: ChaveIndicadores360Resumo): boolean {
  return chave.expira_em !== null && new Date(chave.expira_em).getTime() <= Date.now();
}
