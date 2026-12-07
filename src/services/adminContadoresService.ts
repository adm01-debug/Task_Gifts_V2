import { supabase } from "@/integrations/supabase/client";

export interface ContadoresAdmin {
  usuarios: number;
  departamentos: number;
  recompensas: number;
  perguntas: number;
  trilhas: number;
}

type RespostaDeContagem = { count: number | null; error: unknown };

/**
 * Contadores das abas do painel admin.
 *
 * O cabeçalho do painel só precisa dos totais. Antes ele baixava a lista
 * completa de perfis, departamentos, recompensas, perguntas e trilhas para
 * chamar `.length`; com `head: true` o PostgREST devolve apenas o `count`.
 */
export async function contarItensAdmin(): Promise<ContadoresAdmin> {
  const respostas = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("departments").select("id", { count: "exact", head: true }),
    supabase.from("shop_rewards").select("id", { count: "exact", head: true }),
    supabase.from("quiz_questions").select("id", { count: "exact", head: true }),
    supabase
      .from("learning_trails")
      .select("id", { count: "exact", head: true })
      .eq("status", "published"),
  ]);

  const erro = (respostas as RespostaDeContagem[]).find((r) => r.error)?.error;
  if (erro) throw erro;

  const [usuarios, departamentos, recompensas, perguntas, trilhas] = respostas;
  return {
    usuarios: usuarios.count ?? 0,
    departamentos: departamentos.count ?? 0,
    recompensas: recompensas.count ?? 0,
    perguntas: perguntas.count ?? 0,
    trilhas: trilhas.count ?? 0,
  };
}
