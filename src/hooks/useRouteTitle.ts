import { useEffect } from "react";
import { useLocation } from "react-router-dom";

import { useBreadcrumbLabels } from "@/contexts/BreadcrumbLabelContext";
import { useOrganization } from "@/hooks/useOrganization";
import { tituloDaRota } from "@/lib/routes";

/**
 * Titulo unico da aba do navegador, aplicado uma vez no App.
 *
 * Antes, SEOHead (44 paginas) e uma dezena de efeitos soltos escreviam
 * `document.title` com separadores diferentes (`|`, `·`, `—`) e as 43 telas
 * restantes ficavam com o titulo generico do index.html. Agora todas mostram
 * `Tela | Task Gifts`, inclusive `useBreadcrumbLabel` (nome real de uma
 * campanha ou trilha). A aba com varias telas abertas e o historico do
 * navegador ficam legiveis.
 */
export function useRouteTitle() {
  const { pathname } = useLocation();
  const labels = useBreadcrumbLabels();
  const registrado = labels?.registrados[pathname];
  // A organizacao (e a marca branca) carrega depois da primeira rota: sem ela
  // na dependencia o sufixo ficava "Task Gifts" ate a proxima navegacao.
  const { data: org } = useOrganization();

  useEffect(() => {
    document.title = tituloDaRota(pathname, registrado);
  }, [pathname, registrado, org?.name]);
}
