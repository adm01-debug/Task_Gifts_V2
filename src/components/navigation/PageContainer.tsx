import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LARGURAS_DA_PAGINA, MARGEM_LATERAL, type LarguraDaPagina } from "@/lib/larguraDaPagina";

/**
 * Anexo A22: um so container de pagina (antes cada tela escolhia a largura no
 * proprio markup, entao o conteudo nao alinhava com o titulo do PageShell).
 *
 * `padrao` e a largura de pagina; `leitura` e para texto corrido; `larga` e
 * para telas de panorama.
 *
 * E073: a margem lateral mora aqui, nao em cada tela. Por ser `px-*`, tem a
 * mesma especificidade do `p-6`/`px-4` que algumas telas ja passam, entao elas
 * nao mudam de posicao - so as que nao passavam nada deixam de encostar na
 * borda.
 */

interface PageContainerProps {
  children: ReactNode;
  className?: string;
  largura?: LarguraDaPagina;
}

export function PageContainer({ children, className, largura = "padrao" }: PageContainerProps) {
  return (
    <div className={cn("mx-auto w-full", MARGEM_LATERAL, LARGURAS_DA_PAGINA[largura], className)}>{children}</div>
  );
}
