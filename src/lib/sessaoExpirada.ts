/**
 * Etapas 28 e 29: reação única a 401 (edge functions, PostgREST, storage).
 * Tenta renovar o token; se a sessão não puder ser renovada, sai deste aparelho
 * e o `ProtectedRoute` leva para `/auth?redirect=`.
 */
import { supabase } from "@/integrations/supabase/client";
import { limparCachesDoUsuario } from "@/lib/logoutCleanup";
import { logger } from "@/services/loggingService";

export function erroDeSessao(erro: unknown): boolean {
  const e = erro as { code?: string; status?: number; message?: string } | null;
  return e?.code === "PGRST301" || e?.status === 401 || /JWT expired/i.test(e?.message ?? "");
}

async function encerrarSessao(): Promise<void> {
  try {
    // "local": só este aparelho. O padrão ("global") derrubaria todos.
    await supabase.auth.signOut({ scope: "local" });
    await limparCachesDoUsuario();
  } catch (err: unknown) {
    logger.apiError("signOut de sessão expirada", err, "sessaoExpirada");
  }
}

/**
 * 401 que sobreviveu a um refresh bem-sucedido: só sai se o Auth confirmar que a
 * sessão morreu. Com sessão viva, quem recusa é a função (gateway ou segredo mal
 * configurado) e sair criaria um laço login -> 401 -> logout.
 */
export async function encerrarSeSessaoMorta(): Promise<void> {
  try {
    const { error } = await supabase.auth.getUser();
    if (!error) return;
    if (error.name === "AuthSessionMissingError" || error.status === 401 || error.status === 403) {
      await encerrarSessao();
    }
  } catch (err: unknown) {
    logger.apiError("conferência de sessão", err, "sessaoExpirada");
  }
}

// Várias chamadas falhando juntas compartilham a mesma renovação.
let renovacao: Promise<boolean> | null = null;

/** `true` quando há token novo e vale repetir a chamada. Sem sessão, não mexe. */
export function renovarSessaoApos401(): Promise<boolean> {
  renovacao ??= renovar().finally(() => {
    renovacao = null;
  });
  return renovacao;
}

async function renovar(): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return false;
    const { error } = await supabase.auth.refreshSession();
    if (!error) return true;
    // Falha de rede não prova que a sessão morreu.
    if (error.name !== "AuthRetryableFetchError") await encerrarSessao();
  } catch (err: unknown) {
    logger.apiError("renovação de sessão", err, "sessaoExpirada");
  }
  return false;
}
