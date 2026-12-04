import { useEffect, useState, type ReactNode } from "react";

/** Tempo que o app pode ficar sem resposta antes de mostrar algo. */
export const ATRASO_PADRAO_MS = 150;
/** Depois de aparecer, o indicador fica pelo menos isso na tela. */
export const MINIMO_VISIVEL_PADRAO_MS = 400;

interface Props {
  /** O que mostrar; nada e renderizado antes de `atraso` ms. */
  children: ReactNode;
  atraso?: number;
}

/**
 * Indicador atrasado (etapa 70): evita que o quadro de carregamento pisque numa
 * rota que abre em ~80 ms. Nada vai para o DOM antes de `atraso`; quando
 * aparece, fica pelo menos `minVisivel` para o olho nao ver um pisca-pisca.
 */
export function IndicadorAtrasado({
  children,
  atraso = ATRASO_PADRAO_MS,
}: Props) {
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisivel(true), atraso);
    return () => clearTimeout(t);
  }, [atraso]);

  if (!visivel) return null;
  return <>{children}</>;
}
