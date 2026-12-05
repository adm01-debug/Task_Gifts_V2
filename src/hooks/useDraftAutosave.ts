import { useCallback, useEffect, useRef, useState } from "react";

/** Versao do formato: rascunho de outra versao e descartado, nunca quebra o parse. */
const VERSAO = 1;
/** Rascunho velho perde valor (a quest pode ter mudado); 7 dias e o limite. */
const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000;
const ATRASO_MS = 800;

interface RascunhoGravado<T> {
  v: number;
  at: number;
  dados: T;
}

export interface RascunhoSalvo<T> {
  dados: T;
  /** Horario em que foi gravado, para o aviso "Retomar rascunho das 14:32?". */
  quando: Date;
}

function lerSempre<T>(chave: string): RascunhoSalvo<T> | null {
  // localStorage bloqueado (modo privado, cota cheia) nao pode quebrar a tela.
  try {
    const bruto = window.localStorage.getItem(chave);
    if (!bruto) return null;
    const gravado = JSON.parse(bruto) as RascunhoGravado<T>;
    if (gravado?.v !== VERSAO || typeof gravado.at !== "number" || !gravado.dados) return null;
    if (Date.now() - gravado.at > VALIDADE_MS) return null;
    return { dados: gravado.dados, quando: new Date(gravado.at) };
  } catch {
    return null;
  }
}

/**
 * Rascunho local de formulario (etapa 149): grava em localStorage 800 ms depois
 * da ultima alteracao e oferece o que sobrou para retomar. `ativo=false` desliga
 * a gravacao (ex.: enquanto o formulario ainda nao carregou ou ja foi salvo).
 */
export function useDraftAutosave<T>(chave: string, dados: T, ativo = true) {
  const [rascunho, setRascunho] = useState<RascunhoSalvo<T> | null>(() => lerSempre<T>(chave));
  const serializado = JSON.stringify(dados);
  const ultimaGravacao = useRef<string | null>(null);

  useEffect(() => {
    if (!ativo) return;
    // Mesmo conteudo (ex.: restaurado) nao vira nova gravacao.
    if (ultimaGravacao.current === serializado) return;
    const timer = window.setTimeout(() => {
      try {
        const gravado: RascunhoGravado<unknown> = { v: VERSAO, at: Date.now(), dados: JSON.parse(serializado) };
        window.localStorage.setItem(chave, JSON.stringify(gravado));
        ultimaGravacao.current = serializado;
      } catch {
        // Sem espaco ou sem localStorage: segue sem rascunho.
      }
    }, ATRASO_MS);
    return () => window.clearTimeout(timer);
  }, [chave, serializado, ativo]);

  const limpar = useCallback(() => {
    try {
      window.localStorage.removeItem(chave);
    } catch {
      // nada a fazer
    }
    ultimaGravacao.current = null;
    setRascunho(null);
  }, [chave]);

  const descartar = useCallback(() => setRascunho(null), []);

  return { rascunho, limpar, descartar };
}
