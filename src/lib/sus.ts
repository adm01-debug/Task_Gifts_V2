/**
 * System Usability Scale - SUS (etapa 187 do plano de UX).
 *
 * 10 afirmacoes, escala 1-5. Alternadas: as impares sao positivas e contam
 * (nota - 1); as pares sao negativas e contam (5 - nota). A soma vai de 0 a 40
 * e e multiplicada por 2,5 para virar 0-100. Meta de mercado: 68.
 *
 * Reusa o motor de Pulse (perguntas tipo "rating"), sem tabela nova.
 */

/** Perguntas traduzidas, na ordem oficial (Brooke, 1996). */
export const PERGUNTAS_SUS = [
  "Eu acho que gostaria de usar este sistema com frequência.",
  "Achei o sistema desnecessariamente complexo.",
  "Achei o sistema fácil de usar.",
  "Acho que precisaria do apoio de uma pessoa técnica para conseguir usar este sistema.",
  "Achei que as várias funções do sistema estavam bem integradas.",
  "Achei que havia muita inconsistência no sistema.",
  "Imagino que a maioria das pessoas aprenderia a usar este sistema muito rápido.",
  "Achei o sistema muito difícil de usar.",
  "Me senti muito confiante ao usar o sistema.",
  "Precisei aprender muitas coisas antes de conseguir usar o sistema.",
] as const;

/** Media de mercado e as faixas de interpretacao (Bangor, Kortum & Miller). */
export const META_SUS = 68;
const LIMITE_ACEITAVEL = 68;
const LIMITE_BOM = 80.3;

/**
 * Score do SUS a partir das 10 notas (1-5), na ordem oficial.
 * Devolve `null` quando faltam respostas: nota parcial enganaria o relatorio.
 */
export function sus(notas: number[]): number | null {
  if (!Array.isArray(notas) || notas.length !== 10) return null;
  let soma = 0;
  for (let i = 0; i < 10; i += 1) {
    const nota = notas[i];
    if (!Number.isFinite(nota) || nota < 1 || nota > 5) return null;
    soma += i % 2 === 0 ? nota - 1 : 5 - nota;
  }
  return Math.round(soma * 2.5 * 10) / 10;
}

export type FaixaSus = "ruim" | "aceitavel" | "bom" | "excelente";

export function faixaSus(score: number): FaixaSus {
  if (score < LIMITE_ACEITAVEL) return "ruim";
  if (score < LIMITE_BOM) return "aceitavel";
  if (score < 90) return "bom";
  return "excelente";
}

/**
 * Extrai as 10 notas de uma resposta do motor de Pulse.
 * `questionIds` vem na ordem oficial das perguntas criadas na pesquisa.
 */
export function susDaResposta(
  answers: Record<string, string | number>,
  questionIds: string[],
): number | null {
  if (questionIds.length !== 10) return null;
  const notas = questionIds.map((id) => {
    const bruto = answers[id];
    return typeof bruto === "string" ? Number(bruto) : bruto;
  });
  return sus(notas as number[]);
}

export interface SusAgrupado {
  score: number;
  respostas: number;
  faixa: FaixaSus;
}

/** Media da rodada. Abaixo de `minimo` respostas nao ha numero: expor seria enganoso. */
export function susMedio(scores: number[], minimo = 5): SusAgrupado | null {
  const validos = scores.filter((s) => Number.isFinite(s));
  if (validos.length < minimo) return null;
  const score = Math.round((validos.reduce((a, b) => a + b, 0) / validos.length) * 10) / 10;
  return { score, respostas: validos.length, faixa: faixaSus(score) };
}

/** Rotulo para a UI, com a meta ao lado para o dono comparar. */
export function rotuloSUS(score: number): string {
  const faixa = faixaSus(score);
  const texto = faixa === "ruim" ? "abaixo da media" : faixa === "aceitavel" ? "aceitavel" : faixa === "bom" ? "bom" : "excelente";
  return `${score.toFixed(1)} · ${texto} (media de mercado ${META_SUS})`;
}
