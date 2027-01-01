import { createContext, useContext, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LARGURAS_DA_PAGINA, MARGEM_LATERAL, type LarguraDaPagina } from "@/lib/larguraDaPagina";

/**
 * Anexo A22: um so container de pagina (antes cada tela escolhia a largura no
 * proprio markup, entao o conteudo nao alinhava com o titulo do PageShell).
 *
 * `padrao` e a largura de pagina; `leitura` e para texto corrido.
 *
 * E073: a margem lateral mora aqui, nao em cada tela. Um container dentro de outro
 * que ja tem margem nao soma a sua; `margem={false}` e para a tela que traz a propria.
 */
const DentroDaMargem = createContext(false);

interface PageContainerProps {
  children: ReactNode;
  className?: string;
  largura?: LarguraDaPagina;
  margem?: boolean;
}

export function PageContainer({ children, className, largura = "padrao", margem = true }: PageContainerProps) {
  const jaTemMargem = useContext(DentroDaMargem);
  return (
    <DentroDaMargem.Provider value={jaTemMargem || margem}>
      <div
        className={cn("mx-auto w-full", margem && !jaTemMargem && MARGEM_LATERAL, LARGURAS_DA_PAGINA[largura], className)}
      >
        {children}
      </div>
    </DentroDaMargem.Provider>
  );
}
