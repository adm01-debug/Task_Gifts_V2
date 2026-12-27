/**
 * Preferencias de gesto e atalho do app (painel de Acessibilidade).
 *
 * Ficam em localStorage e num evento proprio do window porque quem consome
 * (`useSwipeNavigation` e `useKeyboardShortcuts`) vive fora do
 * AccessibilityProvider: o swipe e ligado na raiz, acima dos providers.
 *
 * Regra de ouro: sem valor salvo, tudo ligado. Desligar e decisao explicita
 * de acessibilidade (WCAG 2.5.1 e 2.1.4) e tem que sobreviver ao reload.
 */

const CHAVE = "taskgifts-preferencias-de-apoio";

export interface PreferenciasDeApoio {
  /** Gesto de deslizar da borda esquerda para voltar. */
  gestosDeVoltar: boolean;
  /** Atalhos de tecla unica (G + letra, "?"). */
  atalhosDeTeclado: boolean;
}

const PADRAO: PreferenciasDeApoio = {
  gestosDeVoltar: true,
  atalhosDeTeclado: true,
};

type Chave = keyof PreferenciasDeApoio;

interface DetalheDoEvento {
  chave: Chave;
  valor: boolean;
}

export const EVENTO_PREFERENCIAS = "taskgifts:preferencias-de-apoio";

export function lerPreferenciasDeApoio(): PreferenciasDeApoio {
  try {
    // Dentro do try: com storage bloqueado ate o `typeof localStorage` lanca.
    if (typeof localStorage === "undefined") return PADRAO;
    const salvo = localStorage.getItem(CHAVE);
    if (!salvo) return PADRAO;
    const dados = JSON.parse(salvo) as Partial<PreferenciasDeApoio>;
    return {
      gestosDeVoltar: dados.gestosDeVoltar !== false,
      atalhosDeTeclado: dados.atalhosDeTeclado !== false,
    };
  } catch {
    return PADRAO;
  }
}

export function lerPreferenciaDeApoio(chave: Chave): boolean {
  return lerPreferenciasDeApoio()[chave];
}

export function salvarPreferenciaDeApoio(chave: Chave, valor: boolean): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(CHAVE, JSON.stringify({ ...lerPreferenciasDeApoio(), [chave]: valor }));
  } catch {
    // Storage cheio ou bloqueado: o evento abaixo avisa quem esta na tela agora.
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<DetalheDoEvento>(EVENTO_PREFERENCIAS, { detail: { chave, valor } }),
    );
  }
}

/** Assina a mudanca de uma preferencia; devolve a funcao de cancelar. */
export function aoMudarPreferenciaDeApoio(
  chave: Chave,
  ouvinte: (valor: boolean) => void,
): () => void {
  if (typeof window === "undefined") return () => {};
  const escuta = (evento: Event) => {
    const detalhe = (evento as CustomEvent<DetalheDoEvento>).detail;
    if (!detalhe || detalhe.chave !== chave) return;
    ouvinte(detalhe.valor);
  };
  window.addEventListener(EVENTO_PREFERENCIAS, escuta);
  return () => window.removeEventListener(EVENTO_PREFERENCIAS, escuta);
}

/** Estado vivo do arrasto de voltar, para o indicador nao exigir 3o listener. */
export interface ProgressoDoSwipe {
  ativo: boolean;
  progresso: number;
}

let progressoAtual: ProgressoDoSwipe = { ativo: false, progresso: 0 };
const ouvintes = new Set<(estado: ProgressoDoSwipe) => void>();

export function publicarProgressoDoSwipe(estado: ProgressoDoSwipe) {
  if (progressoAtual.ativo === estado.ativo && progressoAtual.progresso === estado.progresso) return;
  progressoAtual = estado;
  ouvintes.forEach((ouvinte) => ouvinte(estado));
}

export function lerProgressoDoSwipe(): ProgressoDoSwipe {
  return progressoAtual;
}

export function aoMudarProgressoDoSwipe(ouvinte: (estado: ProgressoDoSwipe) => void): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}
