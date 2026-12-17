/**
 * Etapa 174: a notificacao leva de volta ao item que a motivou.
 *
 * O destino (`?highlight=<tipo>:<id>`) e' calculado por `resolveNotificationUrl`.
 * Esta pagina rola ate o elemento do item (`data-destaque="<tipo>:<id>"`),
 * aplica realce por ~3s e remove o parametro da URL para o link nao repetir o
 * efeito ao recarregar. Item que nao existe mais vira aviso honesto.
 *
 * `useRealceDeNotificacao` e' o helper para uma lista; `DestaqueDeNotificacao`
 * e' o componente que monta o observador global na rota destino.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";

export const DURACAO_REALCE_MS = 3_000;
export const PARAMETRO_DESTAQUE = "highlight";

export interface Destaque {
  tipo: string;
  id: string;
}

/** Le `?highlight=tipo:id`; valor malformado devolve null. */
export function lerDestaque(valor: string | null): Destaque | null {
  if (!valor) return null;
  const [tipo, ...resto] = valor.split(":");
  const id = resto.join(":");
  if (!tipo || !id) return null;
  return { tipo, id };
}

/** Atributo aplicado no elemento do item: `data-destaque="achievement:42"`. */
export function atributoDestaque(destaque: Destaque | null): Record<string, string> {
  return destaque ? { "data-destaque": `${destaque.tipo}:${destaque.id}` } : {};
}

/**
 * Remove `?highlight` da URL e avisa quando o item pedido nao esta' na tela.
 * `encontrado` chega depois do primeiro render dos dados.
 */
export function useDestaqueDaUrl(encontrado: boolean, carregando = false) {
  const [params, setParams] = useSearchParams();
  const destaque = lerDestaque(params.get(PARAMETRO_DESTAQUE));
  const jaAvisou = useRef<string | null>(null);

  const limpar = useCallback(() => {
    const copia = new URLSearchParams(params.toString());
    copia.delete(PARAMETRO_DESTAQUE);
    setParams(copia, { replace: true });
  }, [params, setParams]);

  useEffect(() => {
    if (!destaque) return;
    const chave = `${destaque.tipo}:${destaque.id}`;
    if (encontrado) {
      const alvo = document.querySelector(`[data-destaque="${chave}"]`);
      if (alvo) {
        alvo.scrollIntoView({ behavior: "smooth", block: "center" });
        alvo.classList.add("ring-2", "ring-primary", "ring-offset-2", "ring-offset-background");
        const timer = setTimeout(() => {
          alvo.classList.remove("ring-2", "ring-primary", "ring-offset-2", "ring-offset-background");
        }, DURACAO_REALCE_MS);
        return () => clearTimeout(timer);
      }
    }
    if (!carregando && !encontrado && jaAvisou.current !== chave) {
      jaAvisou.current = chave;
      toast.info("Este item não está mais disponível");
      limpar();
    }
  }, [destaque, encontrado, carregando, limpar]);

  return { destaque, limpar };
}

/**
 * Realce de um item dentro de uma lista ja' carregada.
 * Devolve o estado do item (destaque pendente, realcado agora) e o atributo
 * `data-destaque` a espalhar no elemento.
 */
export function useRealceDeNotificacao(tipo: string, id: string) {
  const [params] = useSearchParams();
  const destaque = lerDestaque(params.get(PARAMETRO_DESTAQUE));
  const pendente = destaque?.tipo === tipo && destaque?.id === id;
  const [realcado, setRealcado] = useState(pendente);

  useEffect(() => {
    if (!pendente) return;
    const timer = setTimeout(() => setRealcado(false), DURACAO_REALCE_MS);
    return () => clearTimeout(timer);
  }, [pendente]);

  return { realcado, atributos: pendente ? { "data-destaque": `${tipo}:${id}` } : {} };
}
