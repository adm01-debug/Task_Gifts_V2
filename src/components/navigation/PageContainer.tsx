import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LARGURAS_DA_PAGINA, type LarguraDaPagina } from "@/lib/larguraDaPagina";

/**
 * Anexo A22: um so container de pagina (antes cada tela escolhia a largura no
 * proprio markup, entao o conteudo nao alinhava com o titulo do PageShell).
 *
 * `padrao` e a largura de pagina; `leitura` e para texto corrido.
 */

interface PageContainerProps {
  children: ReactNode;
  className?: string;
  largura?: LarguraDaPagina;
}

export function PageContainer({ children, className, largura = "padrao" }: PageContainerProps) {
  return <div className={cn("mx-auto w-full", LARGURAS_DA_PAGINA[largura], className)}>{children}</div>;
}
