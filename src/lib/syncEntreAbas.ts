/**
 * Etapa 167 — aviso de "algo mudou" entre abas do mesmo navegador.
 *
 * O saldo e o estoque sao gravados no servidor; sem isso, a aba B ficava com o
 * numero antigo ate ela ser recarregada. Aqui so publicamos QUAIS chaves
 * mudaram e cada aba decide invalidar as suas — nunca o dado em si.
 *
 * - `BroadcastChannel` quando existe; senao, evento `storage` com timestamp no
 *   valor (o `storage` nao dispara na aba que escreveu, e valor igual nao
 *   dispara nada em lugar nenhum).
 * - Nao usamos `notifications`: ela ja e cross-aba por Realtime.
 */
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
export function publicarMudanca(chaves: ChavesParaInvalidar) {
  if (chaves.length === 0) return;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const canal = new BroadcastChannel(CANAL_SYNC_ABAS);
      canal.postMessage({ keys: chaves });
      canal.close();
      return;
    }
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(CHAVE_STORAGE, JSON.stringify({ keys: chaves, t: Date.now() }));
    }
  } catch {
    // Sem canal: a proxima troca de foco refaz o fetch (refetchOnWindowFocus).
  }
}

/** Escuta os avisos das outras abas. Devolve a funcao de cancelar. */
export function escutarMudancas(escutar: Escuta): () => void {
  let canal: BroadcastChannel | null = null;
  const aoReceber = (evento: MessageEvent) => escutar(paraChaves(evento.data));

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
      escutar(paraChaves(JSON.parse(evento.newValue)));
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
