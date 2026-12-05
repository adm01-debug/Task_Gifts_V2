import { createContext } from "react";

/**
 * Titulo que o PageShell declara para a tela atual. O `useRouteTitle` (montado
 * uma vez no App) le daqui para montar `document.title`, entao a pagina nao
 * precisa escrever no titulo e o SEOHead nao compete pelo mesmo campo.
 */
export const PageTitleContext = createContext<string | null>(null);
