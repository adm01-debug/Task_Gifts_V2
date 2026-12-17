/**
 * Teste A/B deterministico no cliente (Anexo A, item A24).
 *
 * Sem backend novo e sem tabela: o participante cai sempre no mesmo grupo
 * porque o sorteio e o hash de `chave|id do usuario`. Recarregar, relogar ou
 * trocar de aba nao muda o grupo. Sem usuario identificado o resultado e
 * sempre o controle (variantes[0]) — dado anonimo nao entra em teste.
 *
 * Uso:
 *   const { ehVariante, expor } = useExperiment("onboarding_abertura", {
 *     variantes: ["tutorial", "checklist"],
 *     sujeito: user?.id,
 *   });
 *   useEffect(() => { expor(); }, [expor]); // conta a exposicao uma vez
 */
import { useCallback, useMemo, useRef } from "react";
import { track } from "@/lib/trackEventos";

export interface OpcoesDoExperimento {
  /** A primeira variante e o controle, usada quando nao ha usuario. */
  variantes: readonly string[];
  /** Pesos relativos; ausente = partes iguais. Precisa ter o mesmo tamanho. */
  pesos?: readonly number[];
  /** Identificador estavel do participante (id do usuario). */
  sujeito?: string | null;
}

export interface ResultadoDoExperimento {
  variante: string;
  ehControle: boolean;
  ehVariante: (variante: string) => boolean;
  ativo: boolean;
  /** Registra uma unica exposicao por montagem. */
  expor: () => void;
}

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/** FNV-1a de 32 bits: barato, estavel e sem dependencia. */
export function hashDoExperimento(texto: string): number {
  let hash = FNV_OFFSET;
  for (let i = 0; i < texto.length; i += 1) {
    hash ^= texto.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash >>> 0;
}

function pesosValidos(pesos: readonly number[] | undefined, quantidade: number): number[] | null {
  if (!pesos || pesos.length !== quantidade) return null;
  if (pesos.some((peso) => !Number.isFinite(peso) || peso <= 0)) return null;
  return [...pesos];
}

/** Sorteio puro: mesma chave + mesmo sujeito = mesma variante, sempre. */
export function varianteDoExperimento(chave: string, opcoes: OpcoesDoExperimento): string {
  const { variantes, pesos, sujeito } = opcoes;
  const controle = variantes[0] ?? "";
  if (!variantes.length) return "";
  if (!sujeito) return controle;

  const listaDePesos = pesosValidos(pesos, variantes.length) ?? variantes.map(() => 1);
  const total = listaDePesos.reduce((soma, peso) => soma + peso, 0);
  const alvo = hashDoExperimento(`${chave}|${sujeito}`) % total;

  let acumulado = 0;
  for (let i = 0; i < variantes.length; i += 1) {
    acumulado += listaDePesos[i];
    if (alvo < acumulado) return variantes[i];
  }
  return controle;
}

export function useExperiment(
  chave: string,
  opcoes: OpcoesDoExperimento,
): ResultadoDoExperimento {
  const { variantes, pesos, sujeito } = opcoes;
  const assinaturaDasVariantes = variantes.join(",");
  const assinaturaDosPesos = pesos?.join(",") ?? "";

  const variante = useMemo(
    () => varianteDoExperimento(chave, { variantes, pesos, sujeito }),
    // As assinaturas evitam recalculo quando o chamador passa array inline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chave, sujeito, assinaturaDasVariantes, assinaturaDosPesos],
  );

  const jaExpos = useRef(false);
  const expor = useCallback(() => {
    // Sem usuario identificado nao entrou no teste: nao conta exposicao.
    if (!sujeito || jaExpos.current) return;
    jaExpos.current = true;
    track("experimento_exposicao", { chave, variante });
  }, [chave, variante, sujeito]);

  const ehVariante = useCallback(
    (alvo: string) => variante === alvo,
    [variante],
  );

  return {
    variante,
    ehControle: variante === (variantes[0] ?? ""),
    ehVariante,
    ativo: Boolean(sujeito),
    expor,
  };
}
