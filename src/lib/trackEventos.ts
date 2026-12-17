/**
 * Ponto unico de evento de UX do front (etapas 183, 184, 185 e 193 do plano de UX).
 *
 * Os eventos ficam numa fila em memoria e sao entregues por quem os consome
 * (`registrarDestinoDeEventos`). Hoje o destino e o Sentry (breadcrumb +
 * message), que ja esta inicializado no main.tsx; quando a tabela `ux_events`
 * entrar (etapa 193, depende de migration), o destino vira um insert em lote
 * sem mexer nos chamadores.
 *
 * Nunca lanca: telemetria com erro nao pode quebrar a navegacao.
 */

export type NomeDeEvento =
  | "nav_back"
  | "route_404"
  | "vital"
  // Anexo A15: frustracao na navegacao (rage-click e toque morto).
  | "nav_rage_click"
  | "nav_toque_morto"
  | "page_view"
  // Etapa 195: funil do formulario. `form_start` no primeiro campo tocado,
  // `form_submit_error` so com o nome do campo, `form_abandon` na saida suja.
  | "form_start"
  | "form_submit_ok"
  | "form_submit_error"
  | "form_abandon"
  // Anexo A24: exposicao de teste A/B (variante que o usuario realmente viu).
  | "experimento_exposicao";
export type DadosDoEvento = Record<string, string | number | boolean | null | undefined>;

type Destino = (evento: NomeDeEvento, dados: DadosDoEvento) => void;

const destinos: Destino[] = [];
const fila: { evento: NomeDeEvento; dados: DadosDoEvento; ts: number }[] = [];

/** Limite de memoria para o caso de o destino falhar ou nao existir. */
const TAMANHO_MAXIMO_DA_FILA = 100;

function coletaPermitida(): boolean {
  // Opt-in (etapa 193): sem VITE_ENABLE_ANALYTICS="true" explicito nada sai do
  // navegador. O .env.example traz "true" apenas como documentacao da flag; os
  // ambientes da Vercel decidem. Desligado tambem pelo Do-Not-Track do navegador.
  if (import.meta.env.VITE_ENABLE_ANALYTICS !== "true") return false;
  if (typeof navigator !== "undefined" && navigator.doNotTrack === "1") return false;
  return true;
}

/** Exposto para o consumidor que grava no banco decidir se vale enfileirar. */
export function coletaDeEventosPermitida(): boolean {
  return coletaPermitida();
}

/** Reduz a URL ao padrao da rota: ids viram `:id`, query e hash saem fora. */
export function padraoDaRota(caminho: string): string {
  if (!caminho) return "/";
  const semQuery = caminho.split(/[?#]/)[0] || "/";
  const segmentos = semQuery.split("/").filter(Boolean).map((segmento) => {
    if (segmento.length >= 20) return ":id";
    if (/^\d+$/.test(segmento)) return ":id";
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segmento)) return ":id";
    // Etapa 193: slug de identificador (mistura letra e numero, sem hifen, ex.:
    // abc123, a1b2c3). Palavra da rota — /loja, /admin, /minha-area — nao tem
    // digito e continua literal, entao o menu nao vira tudo ":id".
    if (!/-/.test(segmento) && /\d/.test(segmento) && /[a-z]/i.test(segmento) && segmento.length >= 5) return ":id";
    return segmento;
  });
  return segmentos.length ? "/" + segmentos.join("/") : "/";
}

export function track(evento: NomeDeEvento, dados: DadosDoEvento = {}): void {
  try {
    if (!coletaPermitida()) return;
    const registro = { evento, dados, ts: Date.now() };
    fila.push(registro);
    if (fila.length > TAMANHO_MAXIMO_DA_FILA) fila.shift();
    for (const destino of destinos) {
      try {
        destino(evento, dados);
      } catch {
        // Um destino quebrado nao pode derrubar a navegacao nem os outros.
      }
    }
  } catch {
    // Ignorado de proposito: telemetria e sempre best-effort.
  }
}

/** Liga um consumidor de eventos. Devolve a funcao que o remove. */
export function registrarDestinoDeEventos(destino: Destino): () => void {
  destinos.push(destino);
  return () => {
    const indice = destinos.indexOf(destino);
    if (indice >= 0) destinos.splice(indice, 1);
  };
}

/** Fila em memoria (usado pelo destino e pelos testes). */
export function eventosNaFila() {
  return [...fila];
}

/** So para teste: zera a fila entre casos. */
export function limparEventos(): void {
  fila.length = 0;
}

/**
 * Dedupe do 404 por caminho (etapa 184): StrictMode monta o efeito duas vezes e
 * voltar para a mesma rota morta nao e um 404 novo. Devolve `true` quando o
 * evento ja tinha sido emitido nesta sessao.
 */
const quatroCentoEQuatroVistos = new Set<string>();

export function registrarQuatroCentoEQuatro(caminho: string, estado: unknown): boolean {
  const chave = caminho + (estado ? JSON.stringify(estado) : "");
  if (quatroCentoEQuatroVistos.has(chave)) return true;
  quatroCentoEQuatroVistos.add(chave);
  return false;
}

/** Referrer interno (mesma origem) vira o padrao da pagina anterior; externo fica "externo". */
export function referrerDeOrigem(referrer: string): string {
  if (!referrer) return "nenhum";
  try {
    const url = new URL(referrer);
    if (typeof window !== "undefined" && url.origin === window.location.origin) {
      return padraoDaRota(url.pathname);
    }
    return "externo";
  } catch {
    return "externo";
  }
}

/** So para teste: esquece os 404 ja emitidos. */
export function limparQuatroCentoEQuatro(): void {
  quatroCentoEQuatroVistos.clear();
}
