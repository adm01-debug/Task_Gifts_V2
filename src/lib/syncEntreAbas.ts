/**
 * Etapa 167 — aviso de "algo mudou" entre abas do mesmo navegador.
 *
 * O saldo e o estoque sao gravados no servidor; sem isso, a aba B ficava com o
 * numero antigo ate ela ser recarregada. Aqui so publicamos QUAIS chaves
 * mudaram e cada aba decide invalidar as suas — nunca o dado em si.
 *
 * - A mensagem leva o id da aba: um `BroadcastChannel` novo entrega tambem ao
 *   ouvinte da propria aba.
 * - `BroadcastChannel` quando existe; senao, evento `storage` com timestamp no
 *   valor (o `storage` nao dispara na aba que escreveu, e valor igual nao
 *   dispara nada em lugar nenhum).
 * - Nao usamos `notifications`: ela ja e cross-aba por Realtime.
 */
import type { QueryClient } from "@tanstack/react-query";

export const CANAL_SYNC_ABAS = "tg-sync";
const CHAVE_STORAGE = "tg-sync-aviso";

export type ChavesParaInvalidar = readonly (readonly string[])[];

type Escuta = (chaves: ChavesParaInvalidar) => void;

function paraChaves(dado: unknown): ChavesParaInvalidar {
  if (!dado || typeof dado !== "object") return [];
  const keys = (dado as { keys?: unknown }).keys;
  if (!Array.isArray(keys)) return [];
  return keys.filter((k): k is readonly string[] => Array.isArray(k));
}

/**
 * Avisa as outras abas que as chaves informadas mudaram.
 * Silencioso por desenho: navegador sem suporte (ou armazenamento bloqueado)
 * nao pode quebrar um resgate que ja deu certo.
 */
export function publicarMudanca(chaves: ChavesParaInvalidar, aba?: string) {
  if (chaves.length === 0) return;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const canal = new BroadcastChannel(CANAL_SYNC_ABAS);
      canal.postMessage({ keys: chaves, aba });
      canal.close();
      return;
    }
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(CHAVE_STORAGE, JSON.stringify({ keys: chaves, aba, t: Date.now() }));
    }
  } catch {
    // Sem canal: a proxima troca de foco refaz o fetch (refetchOnWindowFocus).
  }
}

/** Escuta os avisos das outras abas. Devolve a funcao de cancelar. */
export function escutarMudancas(escutar: Escuta, propriaAba?: string): () => void {
  let canal: BroadcastChannel | null = null;
  const entregar = (dado: unknown) => {
    if (propriaAba && (dado as { aba?: unknown } | null)?.aba === propriaAba) return;
    escutar(paraChaves(dado));
  };
  const aoReceber = (evento: MessageEvent) => entregar(evento.data);

  try {
    if (typeof BroadcastChannel !== "undefined") {
      canal = new BroadcastChannel(CANAL_SYNC_ABAS);
      canal.onmessage = aoReceber;
    }
  } catch {
    canal = null;
  }

  const aoStorage = (evento: StorageEvent) => {
    if (evento.key !== CHAVE_STORAGE || !evento.newValue) return;
    try {
      entregar(JSON.parse(evento.newValue));
    } catch {
      // valor corrompido: ignora
    }
  };

  if (typeof window !== "undefined") window.addEventListener("storage", aoStorage);

  return () => {
    canal?.close();
    if (typeof window !== "undefined") window.removeEventListener("storage", aoStorage);
  };
}

/** Realtime ja cobre notificacoes e kudos; nao duplicar (2 refetches por aba). */
const cobertaPorRealtime = (chave: readonly unknown[]) =>
  chave[0] === "notifications" || chave[0] === "kudos";

/**
 * Liga o QueryClient desta aba ao canal. So sai aviso de mudanca LOCAL:
 * invalidacao, `setQueryData` e o fetch que conclui uma invalidacao local (uma
 * segunda mutation com o refetch ainda no ar nao emite `invalidate` de novo).
 * Fetch comum e o refetch causado por aviso recebido nao voltam para o canal:
 * sem isso, a aba A e a B se avisam para sempre.
 */
export function sincronizarEntreAbas(queryClient: QueryClient): () => void {
  const aba = Math.random().toString(36).slice(2);
  const invalidadasAqui = new Set<string>();
  let aplicandoAviso = false;

  const pararCache = queryClient.getQueryCache().subscribe((evento) => {
    if (evento.type !== "updated") return;
    const { action, query } = evento;
    if (action.type === "invalidate") {
      if (aplicandoAviso) return;
      invalidadasAqui.add(query.queryHash);
    } else if (action.type !== "success") {
      return;
    } else if (!action.manual && !invalidadasAqui.delete(query.queryHash)) {
      return;
    }
    const chave = query.queryKey;
    if (chave.length === 0 || cobertaPorRealtime(chave)) return;
    publicarMudanca([chave.filter((parte: unknown): parte is string => typeof parte === "string")], aba);
  });

  const pararCanal = escutarMudancas((chaves) => {
    // O `invalidate` e emitido de forma sincrona dentro de `invalidateQueries`.
    aplicandoAviso = true;
    chaves.forEach((chave) => {
      if (!cobertaPorRealtime(chave)) void queryClient.invalidateQueries({ queryKey: chave });
    });
    aplicandoAviso = false;
  }, aba);

  return () => {
    pararCache();
    pararCanal();
  };
}
