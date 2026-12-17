import { supabase } from "@/integrations/supabase/client";
import { usuarioDaSessao } from "@/lib/authSessao";
import { logger } from "@/services/loggingService";

/**
 * Etapa 196: micro-feedback "Esta tela ajudou?" (CES) gravado em `ux_feedback`.
 *
 * O texto livre e opcional e sempre truncado em 280 caracteres — o banco
 * tambem tem CHECK. O autor do comentario nao e exposto para gestor.
 */

export const LIMITE_DO_COMENTARIO = 280;
export const DIAS_DE_ESPERA_ENTRE_PROMPTS = 14;
export const DIAS_DE_SILENCIO_NA_MESMA_ROTA = 30;

const CHAVE_ULTIMO_PROMPT = "ux_feedback:ultimo_prompt";
const chaveDaRota = (rota: string) => `ux_feedback:rota:${rota}`;

export type VotoDeTela = {
  ajudou: boolean;
  rota: string;
  viewport?: string | null;
  release?: string | null;
  comentario?: string | null;
};

export function truncarComentario(texto: string | null | undefined): string | null {
  const limpo = (texto ?? "").trim();
  if (!limpo) return null;
  return limpo.slice(0, LIMITE_DO_COMENTARIO);
}

export function segmentoDoViewport(largura: number): string {
  if (largura < 640) return "mobile";
  if (largura < 1024) return "tablet";
  return "desktop";
}

function lerNumero(chave: string): number | null {
  try {
    const bruto = localStorage.getItem(chave);
    if (!bruto) return null;
    const numero = Number(bruto);
    return Number.isFinite(numero) ? numero : null;
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: number): void {
  try {
    localStorage.setItem(chave, String(valor));
  } catch {
    // Storage bloqueado (modo privado): o prompt aparece, so nao persiste.
  }
}

/** Pode perguntar nesta rota agora? Respeita 14 dias global e 30 dias por rota. */
export function devePerguntar(rota: string, agora = Date.now()): boolean {
  const ultimo = lerNumero(CHAVE_ULTIMO_PROMPT);
  if (ultimo !== null && agora - ultimo < DIAS_DE_ESPERA_ENTRE_PROMPTS * 86_400_000) {
    return false;
  }
  const daRota = lerNumero(chaveDaRota(rota));
  if (daRota !== null && agora - daRota < DIAS_DE_SILENCIO_NA_MESMA_ROTA * 86_400_000) {
    return false;
  }
  return true;
}

/** Rotas de fluxo transacional onde perguntar atrapalha. */
export function rotaBloqueada(caminho: string): boolean {
  return ["/loja", "/auth", "/reset-password", "/forgot-password"].some(
    (prefixo) => caminho === prefixo || caminho.startsWith(`${prefixo}/`),
  );
}

export function marcarPromptMostrado(rota: string, agora = Date.now()): void {
  gravar(CHAVE_ULTIMO_PROMPT, agora);
  gravar(chaveDaRota(rota), agora);
}

export async function salvarVotoDeTela(voto: VotoDeTela): Promise<void> {
  try {
    const usuario = await usuarioDaSessao();
    const userId = usuario?.id;
    if (!userId) return;

    const { error } = await supabase.from("ux_feedback" as never).insert({
      user_id: userId,
      ajudou: voto.ajudou,
      route_pattern: voto.rota,
      viewport: voto.viewport ?? null,
      release: voto.release ?? null,
      comentario: truncarComentario(voto.comentario),
    } as never);

    if (error) {
      logger.warn("ux_feedback: voto nao gravado", "uxFeedbackService", { codigo: error.code });
    }
  } catch (erro) {
    logger.warn("ux_feedback: falha ao gravar", "uxFeedbackService", { erro: String(erro) });
  }
}
