import type { ComponentType } from "react";

/**
 * Regiao principal das telas que nao passam pelo PageShell: sem ela o "Ir para
 * conteudo principal" nao acha alvo e a troca de rota nao leva o foco. Envolve a
 * tela inteira, entao carregamento, erro e "nao encontrado" tambem contam.
 */
export function comRegiaoPrincipal<P extends object>(Tela: ComponentType<P>) {
  return function ComRegiaoPrincipal(props: P) {
    return (
      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <Tela {...props} />
      </main>
    );
  };
}
