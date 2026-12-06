/**
 * Web Vitals de campo, por rota (etapa 185 do plano de UX).
 *
 * Usa PerformanceObserver nativo (sem dependencia nova) para medir LCP, CLS e
 * INP e entrega cada metrica ao `track` com o padrao da rota e o segmento de
 * viewport. O p75 de celular de entrada costuma ser 2x o de desktop, entao
 * mobile e desktop nunca devem ser misturados no mesmo relatorio.
 *
 * Metas Google (p75): LCP <= 2500 ms, INP <= 200 ms, CLS <= 0,1.
 */

import { padraoDaRota, track } from "./trackEventos";

export type NomeDeVital = "LCP" | "CLS" | "INP" | "TTFB";
export type ClassificacaoDeVital = "bom" | "precisa-melhorar" | "ruim";
export type SegmentoDeViewport = "mobile" | "desktop";

export const METAS: Record<NomeDeVital, { bom: number; aceitavel: number }> = {
  LCP: { bom: 2500, aceitavel: 4000 },
  INP: { bom: 200, aceitavel: 500 },
  CLS: { bom: 0.1, aceitavel: 0.25 },
  TTFB: { bom: 800, aceitavel: 1800 },
};

/** Regra do web.dev: <= bom, <= aceitavel conta como "precisa melhorar", acima e "ruim". */
export function classificar(nome: NomeDeVital, valor: number): ClassificacaoDeVital {
  const meta = METAS[nome];
  if (!meta) return "ruim";
  if (valor <= meta.bom) return "bom";
  if (valor <= meta.aceitavel) return "precisa-melhorar";
  return "ruim";
}

/** Segmenta por largura de tela: colaborador de loja/producao usa celular simples. */
export function segmentoDeViewport(largura: number): SegmentoDeViewport {
  return largura && largura >= 1024 ? "desktop" : "mobile";
}

/** Arredonda como o web.dev mostra: CLS tem 3 casas, tempo e inteiro em ms. */
export function valorArredondado(nome: NomeDeVital, valor: number): number {
  return nome === "CLS" ? Math.round(valor * 1000) / 1000 : Math.round(valor);
}

/** Metrica pronta para envio. `rota` sempre no padrao (/trails/:id), nunca com id. */
export function eventoDeVital(
  nome: NomeDeVital,
  valor: number,
  rota: string,
  largura: number,
): { nome: NomeDeVital; valor: number; rota: string; viewport: SegmentoDeViewport; classificacao: ClassificacaoDeVital } {
  const arredondado = valorArredondado(nome, valor);
  return {
    nome,
    valor: arredondado,
    rota: padraoDaRota(rota),
    viewport: segmentoDeViewport(largura),
    classificacao: classificar(nome, arredondado),
  };
}

type Observado = { nome: NomeDeVital; valor: number };

/**
 * Interpreta as entradas de cada tipo e devolve a metrica consolidada.
 * Separado do observador para poder ser testado sem navegador.
 */
export function lerEntradas(tipo: string, entradas: PerformanceEntry[]): Observado | null {
  if (tipo === "largest-contentful-paint") {
    const ultima = entradas[entradas.length - 1];
    return ultima ? { nome: "LCP", valor: ultima.startTime } : null;
  }
  if (tipo === "layout-shift") {
    // Sessoes sem interacao do usuario nao contam (regra do CLS).
    const soma = entradas.reduce((total, entrada) => {
      const layout = entrada as PerformanceEntry & { value?: number; hadRecentInput?: boolean };
      if (layout.hadRecentInput) return total;
      return total + (layout.value ?? 0);
    }, 0);
    return { nome: "CLS", valor: soma };
  }
  if (tipo === "event") {
    const maior = Math.max(...entradas.map((entrada) => entrada.duration));
    return Number.isFinite(maior) ? { nome: "INP", valor: maior } : null;
  }
  if (tipo === "navigation") {
    const navegacao = entradas[0] as PerformanceEntry & { responseStart?: number };
    return navegacao?.responseStart ? { nome: "TTFB", valor: navegacao.responseStart } : null;
  }
  return null;
}

const OBSERVADORES: { tipo: string; opcoes?: PerformanceObserverInit }[] = [];

let iniciado = false;
let rotaAtual = "/";
let largura = 0;

/** A pagina avisa a cada troca de rota; a metrica sai marcada com a rota em que ocorreu. */
export function informarRotaAtualDeVitals(caminho: string): void {
  rotaAtual = caminho;
}

/** So para teste: zera estado entre casos. */
export function reiniciarVitals(): void {
  iniciado = false;
  rotaAtual = "/";
  OBSERVADORES.length = 0;
}

function emitir(observado: Observado): void {
  const evento = eventoDeVital(observado.nome, observado.valor, rotaAtual, largura);
  track("vital", {
    nome: evento.nome,
    valor: evento.valor,
    rota: evento.rota,
    viewport: evento.viewport,
    classificacao: evento.classificacao,
  });
}

/**
 * Liga os observadores uma unica vez (chamado no main.tsx).
 * Sem `PerformanceObserver` no ambiente, nao faz nada.
 */
export function iniciarWebVitals(): void {
  if (iniciado) return;
  if (typeof window === "undefined" || typeof PerformanceObserver === "undefined") return;
  iniciado = true;
  largura = window.innerWidth || 0;

  const acumulado = new Map<string, ObservedEntryLite[]>();
  type ObservedEntryLite = PerformanceEntry & { value?: number; hadRecentInput?: boolean; responseStart?: number };

  const criar = (tipo: string, opcoes?: PerformanceObserverInit) => {
    OBSERVADORES.push({ tipo, opcoes });
    try {
      // O tipo vem do fechamento: a entrada que chega no callback e sempre a do
      // tipo observado por este observador.
      const observador = new PerformanceObserver((lista) => {
        const entradas = lista.getEntries() as ObservedEntryLite[];
        const atuais = (acumulado.get(tipo) ?? []).filter((e) => e.entryType === tipo || tipo === "event").concat(entradas);
        acumulado.set(tipo, atuais.slice(-50));
        const observado = lerEntradas(tipo, atuais);
        if (observado) emitir(observado);
      });
      observador.observe({ type: tipo, buffered: true, ...(opcoes ?? {}) });
    } catch {
      // Navegador sem suporte ao tipo: ignora essa metrica.
    }
  };

  criar("largest-contentful-paint");
  // CLS e acumulativo por sessao; o observador manda todas as entradas.
  criar("layout-shift");
  // durationThreshold so existe no tipo de EventTiming; o cast cobre o lib.dom.
  criar("event", { durationThreshold: 40 } as unknown as PerformanceObserverInit);

  const navegacao = performance.getEntriesByType?.("navigation") ?? [];
  const ttfb = lerEntradas("navigation", navegacao as PerformanceEntry[]);
  if (ttfb) emitir(ttfb);
}
