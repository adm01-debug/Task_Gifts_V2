/**
 * Ponto unico de reporte de erro de tela (etapa 192 do plano de UX).
 *
 * O erro que estoura num error boundary NAO chega ao `window.onerror` — o React
 * o engole. Sem este caminho, a frase "nossa equipe foi notificada" era falsa em
 * todos os boundaries do app.
 *
 * Nunca lanca: telemetria com erro nao pode quebrar a tela de erro.
 */
import * as Sentry from "@sentry/react";
import { envDeExecucao } from "./envDeExecucao";

export type OrigemDoErro = "global" | "raiz" | "secao";

/**
 * Envia o erro e devolve o codigo curto de suporte (id do evento no Sentry),
 * ou `null` quando a coleta nao esta ligada (sem DSN em dev, DNT, kill-switch).
 */
export function reportarErro(
  erro: unknown,
  opcoes: {
    origem: OrigemDoErro;
    /** Nome da secao (so para `origem: "secao"`). */
    secao?: string;
    componentStack?: string | null;
  },
): string | null {
  try {
    const { dsn } = envDeExecucao();
    // Sem DSN o SDK e no-op e `lastEventId()` volta undefined; nao ha codigo a
    // mostrar e a tela NAO pode prometer notificacao.
    if (!dsn) return null;
    if (typeof navigator !== "undefined" && navigator.doNotTrack === "1") return null;

    const id = Sentry.captureException(
      erro instanceof Error ? erro : new Error(String(erro)),
      {
        tags: {
          origem: opcoes.origem,
          ...(opcoes.secao ? { secao: opcoes.secao } : {}),
        },
        // A rota vem do browserTracingIntegration (main.tsx); ler
        // `window.location` aqui evita transformar o boundary de Providers, que
        // fica FORA do Router, num consumidor de `useLocation`.
        extra: { rota: typeof window !== "undefined" ? window.location.pathname : undefined },
        contexts: opcoes.componentStack
          ? { react: { componentStack: opcoes.componentStack } }
          : undefined,
      },
    );
    return id ?? null;
  } catch {
    return null;
  }
}

/** Codigo curto e legivel para o colaborador ditar ao suporte. */
export function encurtarCodigo(id: string): string {
  // Id de evento do Sentry e um UUID hex sem hifens (32 caracteres).
  return id.replace(/-/g, "").slice(0, 8);
}

/** Texto honesto: so promete notificacao quando ha codigo, isto e, envio ativo. */
export function descricaoDoCrash(codigo: string | null): string {
  return codigo
    ? "Encontramos um problema inesperado. Nossa equipe ja foi avisada — informe o codigo abaixo ao suporte."
    : "Encontramos um problema inesperado. Tente novamente; se continuar, avise o suporte e informe a tela onde aconteceu.";
}
