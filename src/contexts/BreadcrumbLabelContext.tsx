import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";

import { atualizarAnuncioDeRota } from "@/lib/anuncioDeRota";

/**
 * Titulos dinamicos (nome real de uma trilha, campanha, assinatura) registrados
 * pela propria pagina de detalhe. O breadcrumb e o Voltar leem daqui antes de
 * cair no rotulo generico do manifesto.
 */
export type TitulosRegistrados = Record<string, string>;

interface BreadcrumbLabelContextValue {
  registrados: TitulosRegistrados;
  registrar: (path: string, label: string) => void;
  esquecer: (path: string) => void;
  /** Descarta os titulos de outras telas ao navegar. */
  limparOutros: (path: string) => void;
}

const BreadcrumbLabelContext = createContext<BreadcrumbLabelContextValue | null>(null);

export function BreadcrumbLabelProvider({ children }: { children: ReactNode }) {
  const [registrados, setRegistrados] = useState<TitulosRegistrados>({});
  // Detalhe com nome real (trilha, campanha) chega depois da tela: reanuncia
  // o titulo que o manifeste nao sabia.
  const pathname = typeof window !== "undefined" ? window.location.pathname : "";
  const registradoAgora = registrados[pathname];
  useLayoutEffect(() => {
    if (registradoAgora) atualizarAnuncioDeRota(registradoAgora);
  }, [pathname, registradoAgora]);

  const valor = useMemo<BreadcrumbLabelContextValue>(
    () => ({
      registrados,
      registrar: (path, label) =>
        setRegistrados((atual) => (atual[path] === label ? atual : { ...atual, [path]: label })),
      esquecer: (path) =>
        setRegistrados((atual) => {
          if (!(path in atual)) return atual;
          const proximo = { ...atual };
          delete proximo[path];
          return proximo;
        }),
      // Fora da tela que registrou, o titulo e esquecido: o hook da pagina
      // re-registra ao voltar para ela.
      limparOutros: (path) =>
        setRegistrados((atual) => {
          if (!Object.keys(atual).some((chave) => chave !== path)) return atual;
          return {};
        }),
    }),
    [registrados]
  );

  return <BreadcrumbLabelContext.Provider value={valor}>{children}</BreadcrumbLabelContext.Provider>;
}

export function useBreadcrumbLabels() {
  return useContext(BreadcrumbLabelContext);
}

/**
 * Registra o titulo real da tela atual. Passar null/undefined volta ao rotulo
 * generico do manifesto (usado enquanto os dados ainda carregam).
 */
export function useBreadcrumbLabel(label: string | null | undefined) {
  const ctx = useBreadcrumbLabels();
  const path = typeof window !== "undefined" ? window.location.pathname : "";

  useLayoutEffect(() => {
    // O titulo registrado vale so para a tela que o registrou: ao navegar, os
    // de outras rotas saem do mapa (senao a lista de campanhas abria com o nome
    // da campanha visitada antes).
    if (ctx) ctx.limparOutros(path);
  }, [ctx, path]);

  useLayoutEffect(() => {
    if (!ctx || !path) return;
    if (label && label.trim()) ctx.registrar(path, label.trim());
    else ctx.esquecer(path);
  }, [ctx, path, label]);
}
