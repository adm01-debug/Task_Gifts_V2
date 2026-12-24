import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LARGURAS_DA_PAGINA, type LarguraDaPagina } from "@/lib/larguraDaPagina";

/**
 * Anexo A22: um so container de pagina (antes cada tela escolhia a largura no
 * proprio markup, entao o conteudo nao alinhava com o titulo do PageShell).
 *
 * `padrao` e a largura de pagina; `leitura` e para texto corrido; `larga` e
 * para telas de panorama.
 *
 * E073: a margem lateral mora aqui, nao em cada tela. `px-sitio` tem a mesma
 * especificidade em todos os breakpoints, entao quem ja passava `p-6` ou
 * `px-4` no className nao muda de posicao - so as telas que nao passavam nada
 * deixam de encostar na borda.
 */

interface PageContainerProps {
  children: ReactNode;
  className?: string;
  largura?: LarguraDaPagina;
}

export function PageContainer({ children, className, largura = "padrao" }: PageContainerProps) {
  return (
    <div className={cn("mx-auto w-full px-sitio", LARGURAS_DA_PAGINA[largura], className)}>{children}</div>
  );
}
