/**
 * Etapa 174: a notificacao leva de volta ao item que a motivou.
 *
 * O destino (`?highlight=<tipo>:<id>`) e' calculado por `resolveNotificationUrl`.
 * Esta pagina rola ate o elemento do item (`data-destaque="<tipo>:<id>"`),
 * aplica realce por ~3s e remove o parametro da URL para o link nao repetir o
 * efeito ao recarregar. Item que nao existe mais vira aviso honesto.
 *
 * `useRealceDeNotificacao` e' o helper para um item de lista; `useDestaqueDaUrl`
 * e' chamado pela pagina destino.
 */
import { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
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
 * Leva a pagina ate o item apontado por `?highlight`: rola ate ele, deixa o
 * realce do item correr e tira o parametro da URL. Item ausente depois de tudo
 * carregado vira aviso; `avisarSeAusente: false` so' limpa a URL, para listas em
 * que a ausencia nao prova que o item deixou de existir.
 */
export function useDestaqueDaUrl(carregando: boolean, avisarSeAusente = true) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const destaque = lerDestaque(params.get(PARAMETRO_DESTAQUE));
  const chave = destaque ? `${destaque.tipo}:${destaque.id}` : null;
  const rolado = useRef<string | null>(null);
  const remocao = useRef<number | undefined>(undefined);
  const limpar = useRef<() => void>(() => {});

  useEffect(() => {
    limpar.current = () => {
      const copia = new URLSearchParams(params);
      copia.delete(PARAMETRO_DESTAQUE);
      setParams(copia, { replace: true, state: location.state });
    };
  });

  // Sair da tela (ou trocar de alvo) cancela a limpeza agendada.
  useEffect(
    () => () => {
      window.clearTimeout(remocao.current);
      rolado.current = null;
    },
    [chave],
  );

  useEffect(() => {
    if (!chave || rolado.current === chave) return;
    // Quadro seguinte: a rolagem ao topo da troca de rota roda no efeito do App,
    // depois dos efeitos da pagina, e desfaria a rolagem ate o item.
    const quadro = requestAnimationFrame(() => {
      const alvo = Array.from(document.querySelectorAll("[data-destaque]")).find(
        (el) => el.getAttribute("data-destaque") === chave,
      );
      if (alvo) {
        rolado.current = chave;
        alvo.scrollIntoView({ behavior: "smooth", block: "center" });
        remocao.current = window.setTimeout(() => limpar.current(), DURACAO_REALCE_MS);
        return;
      }
      if (carregando) return;
      if (avisarSeAusente) toast.info("Este item não está mais disponível");
      limpar.current();
    });
    return () => cancelAnimationFrame(quadro);
  }, [chave, carregando, avisarSeAusente]);
}

/**
 * Realce de um item dentro de uma lista ja' carregada.
 * Devolve o estado do item (realcado agora) e o atributo `data-destaque` a
 * espalhar no elemento. `id` aceita mais de um identificador do mesmo item.
 */
export function useRealceDeNotificacao(tipo: string, id: string | ReadonlyArray<string | undefined>) {
  const [params] = useSearchParams();
  const destaque = lerDestaque(params.get(PARAMETRO_DESTAQUE));
  const ids = typeof id === "string" ? [id] : id;
  const alvo = destaque?.tipo === tipo && ids.includes(destaque.id) ? `${tipo}:${destaque.id}` : null;
  const [terminado, setTerminado] = useState(false);

  useEffect(() => {
    if (!alvo) return;
    const timer = setTimeout(() => setTerminado(true), DURACAO_REALCE_MS);
    return () => {
      clearTimeout(timer);
      setTerminado(false);
    };
  }, [alvo]);

  const atributos: { "data-destaque"?: string } = alvo ? { "data-destaque": alvo } : {};
  return { realcado: alvo !== null && !terminado, atributos };
}
