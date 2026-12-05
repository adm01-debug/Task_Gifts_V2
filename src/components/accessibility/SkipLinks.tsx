import { memo, useCallback } from "react";
import { cn } from "@/lib/utils";

interface SkipLink {
  id: string;
  label: string;
  target: string;
}

interface SkipLinksProps {
  links?: SkipLink[];
  className?: string;
}

const defaultLinks: SkipLink[] = [
  { id: "skip-main", label: "Ir para conteúdo principal", target: "#main-content" },
  { id: "skip-nav", label: "Ir para navegação", target: "#main-nav" },
];

/**
 * Move o foco para o alvo do link. Se o alvo ainda nao existe (rota publica
 * sem <main>), tenta de novo depois do primeiro paint em vez de nao fazer nada.
 */
function focarAlvo(target: string, tentativa = 0) {
  const elemento = document.querySelector<HTMLElement>(target);
  if (!elemento) {
    if (tentativa < 1) {
      window.setTimeout(() => focarAlvo(target, tentativa + 1), 120);
    }
    return;
  }
  if (!elemento.hasAttribute("tabindex")) elemento.setAttribute("tabindex", "-1");
  elemento.focus({ preventScroll: true });
  elemento.scrollIntoView({ behavior: "smooth", block: "start" });
}

/**
 * SkipLinks - Hidden links that become visible on focus for keyboard navigation
 */
export const SkipLinks = memo(function SkipLinks({
  links = defaultLinks,
  className,
}: SkipLinksProps) {
  const pularPara = useCallback((e: React.MouseEvent, target: string) => {
    e.preventDefault();
    focarAlvo(target);
  }, []);

  return (
    <div className={cn("skip-links", className)}>
      {links.map((link) => (
        <a
          key={link.id}
          href={link.target}
          className={cn(
            "sr-only focus:not-sr-only",
            "focus:fixed focus:top-4 focus:left-4 focus:z-[9999]",
            "focus:px-4 focus:py-2 focus:rounded-lg",
            "focus:bg-primary focus:text-primary-foreground",
            "focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
            "transition-all duration-200"
          )}
          onClick={(e) => pularPara(e, link.target)}
        >
          {link.label}
        </a>
      ))}
    </div>
  );
});
