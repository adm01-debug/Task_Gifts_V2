import { lazy, type ComponentType } from "react";
import { logger } from "@/services/loggingService";

/**
 * No maximo uma recarga automatica a cada 30 s por aba: sem a trava, chunk
 * quebrado vira loop. A trava e por tempo porque outro chunk carregar com
 * sucesso nao pode libera-la.
 */
const CHAVE_RECARGA = "recarga-por-chunk";
const JANELA_SEM_RECARGA_MS = 30_000;
const ESPERA_RETRY_MS = 800;

export const erroDeChunk = (erro: unknown): boolean => {
  const mensagem =
    erro instanceof Error ? `${erro.name} ${erro.message}` : typeof erro === "string" ? erro : "";
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk \d+ failed|Unable to preload CSS/i.test(
    mensagem,
  );
};

const recarregarUmaVez = () => {
  // Sem rede a recarga so trocaria o app pela pagina de erro do navegador.
  if (!navigator.onLine) return;
  try {
    const ultima = Number(sessionStorage.getItem(CHAVE_RECARGA) ?? 0);
    if (Date.now() - ultima < JANELA_SEM_RECARGA_MS) return;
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
      return await importar();
    } catch (primeiroErro) {
      if (!erroDeChunk(primeiroErro)) throw primeiroErro;
      logger.error("Falha ao carregar modulo (retry)", "lazyWithRetry", { erro: primeiroErro });
      await new Promise((resolver) => setTimeout(resolver, ESPERA_RETRY_MS));
      try {
        return await importar();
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
 * Cobre os `lazy()` simples, que nao passam pelo factory acima. Sem
 * `preventDefault`: com ele o Vite engole o erro, o `import()` resolve
 * `undefined` e o retry nunca roda.
 */
export function monitorarPreloadQuebrado() {
  if (typeof window === "undefined") return () => {};
  const aoFalharPreload = () => {
    logger.error("Preload de modulo falhou (recarregando uma vez)", "lazyWithRetry");
    recarregarUmaVez();
  };
  window.addEventListener("vite:preloadError", aoFalharPreload as EventListener);
  return () => window.removeEventListener("vite:preloadError", aoFalharPreload as EventListener);
}
