/**
 * Paleta unica dos graficos (etapa 107).
 *
 * As cores vem dos tokens --chart-1..8, que mudam com o tema claro/escuro.
 * Alem da cor, cada serie ganha um traco e marcador proprios: quem nao
 * distingue verde de ambar continua lendo o grafico pela forma.
 */

export const CHART_SERIES_MAX = 8;

const CORES = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(var(--chart-6))",
  "hsl(var(--chart-7))",
  "hsl(var(--chart-8))",
] as const;

/** Primeira e continua, depois alterna tracejado para diferenciar sem cor. */
const TRACOS = ["0", "6 4", "2 3", "10 4", "4 2", "6 2 2 2", "12 3", "3 3"] as const;

/** Formas de marcador que se distinguem em escala de cinza. */
const MARCAS = ["circle", "diamond", "square", "triangle", "cross", "star", "wye", "circle"] as const;

export type Marca = (typeof MARCAS)[number];

export function corDaSerie(indice: number): string {
  return CORES[Math.max(0, indice) % CORES.length];
}

/**
 * Estilo de uma serie. Com mais series do que a paleta, o dono do grafico
 * deve agrupar as extras em "Outros" em vez de repetir cor.
 */
export function estiloDaSerie(indice: number): {
  cor: string;
  tracejado: string;
  marca: Marca;
  largura: number;
} {
  const i = Math.max(0, indice) % CHART_SERIES_MAX;
  return {
    cor: CORES[i],
    tracejado: TRACOS[i],
    marca: MARCAS[i],
    largura: 2,
  };
}

/** Props prontas para `<Line>`/`<Area>` do recharts (traco + marcador distintos). */
export function propsLinha(indice: number) {
  const { cor, tracejado, marca, largura } = estiloDaSerie(indice);
  return {
    stroke: cor,
    strokeWidth: largura,
    strokeDasharray: tracejado === "0" ? undefined : tracejado,
    dot: { r: indice === 0 ? 2 : 3, fill: cor, strokeWidth: 0 },
    activeDot: { r: 4 },
    label: undefined,
  };
}

/** Props prontas para `<Bar>`: series alternadas ficam translucidas e contornadas. */
export function propsBarra(indice: number) {
  const { cor, tracejado } = estiloDaSerie(indice);
  return {
    fill: cor,
    fillOpacity: tracejado === "0" ? 1 : 0.55,
    stroke: cor,
    strokeWidth: tracejado === "0" ? 0 : 1,
    strokeDasharray: tracejado === "0" ? undefined : tracejado,
  };
}

/** Cores fixas do grid/eixo que acompanham o tema. */
export const CORES_EIXO = {
  grade: "hsl(var(--chart-grid))",
  eixo: "hsl(var(--chart-axis))",
} as const;

/** Hook para quem preferir array (BIChartComponents, legendas customizadas). */
export function useChartColors(): string[] {
  return [...CORES];
}

/** Cores da paleta em ordem, sem hook: util em testes e funcoes puras. */
export const CHART_COLORS = CORES;
