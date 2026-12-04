import { lazy, type ComponentType } from "react";
import { logger } from "@/services/loggingService";

/** Uma recarga automatica por aba: sem a flag, chunk quebrado vira loop. */
const CHAVE_RECARGA = "recarga-por-chunk";
const ESPERA_RETRY_MS = 800;

export const erroDeChunk = (erro: unknown): boolean => {
  const mensagem =
    erro instanceof Error ? `${erro.name} ${erro.message}` : typeof erro === "string" ? erro : "";
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk \d+ failed/i.test(
    mensagem,
  );
};

/** Depois de um chunk carregar, a proxima falha pode recarregar de novo. */
export const limparMarcaLiberadaPorChunk = () => {
  try {
    sessionStorage.removeItem(CHAVE_RECARGA);
  } catch {
    // sessionStorage bloqueado (modo privado antigo): a recarga simplesmente
    // perde a memoria e nao loopa, o que ja e aceitavel.
  }
};

const recarregarUmaVez = () => {
  try {
    if (sessionStorage.getItem(CHAVE_RECARGA)) return;
    sessionStorage.setItem(CHAVE_RECARGA, String(Date.now()));
  } catch {
    // sem sessionStorage a protecao contra loop nao existe: nao recarregar.
    return;
  }
  window.location.reload();
};

/**
 * `React.lazy` guarda a promise rejeitada e relanca o erro para sempre, entao
 * "Tentar novamente" nao funciona numa falha de chunk. O retry tem que ficar
 * dentro do factory: uma nova tentativa apos 800 ms e, se ainda falhar, uma
 * unica recarga (a versao nova do app baixa os chunks novos).
 */
export function lazyWithRetry<M>(importar: () => Promise<M>) {
  return criarLazy(() => importar() as Promise<{ default: ComponentType<unknown> }>);
}

function criarLazy<T extends ComponentType<unknown>>(importar: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const modulo = await importar();
      limparMarcaLiberadaPorChunk();
      return modulo;
    } catch (primeiroErro) {
      if (!erroDeChunk(primeiroErro)) throw primeiroErro;
      logger.error("Falha ao carregar modulo (retry)", "lazyWithRetry", { erro: primeiroErro });
      await new Promise((resolver) => setTimeout(resolver, ESPERA_RETRY_MS));
      try {
        const modulo = await importar();
        limparMarcaLiberadaPorChunk();
        return modulo;
      } catch (segundoErro) {
        if (erroDeChunk(segundoErro)) {
          logger.error("Falha apos retry: recarregando uma vez", "lazyWithRetry", { erro: segundoErro });
          recarregarUmaVez();
        }
        throw segundoErro;
      }
    }
  });
}

/**
 * Preload (modulepreload) quebrado nao passa pelo factory: o evento oficial do
 * Vite da a chance de tentar de novo antes de a pagina cair no erro.
 */
export function monitorarPreloadQuebrado() {
  if (typeof window === "undefined") return () => {};
  const aoFalharPreload = (evento: Event) => {
    evento.preventDefault();
    logger.error("Preload de modulo falhou (recarregando uma vez)", "lazyWithRetry");
    recarregarUmaVez();
  };
  window.addEventListener("vite:preloadError", aoFalharPreload as EventListener);
  return () => window.removeEventListener("vite:preloadError", aoFalharPreload as EventListener);
}
