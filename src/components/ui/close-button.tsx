import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CloseButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Rótulo lido pelo leitor de tela. */
  label?: string;
  /** Tamanho do ícone dentro da área de toque. */
  iconClassName?: string;
}

/**
 * Botão de fechar único do app: alvo de 32 px no desktop e 44 px no celular
 * (WCAG 2.2 SC 2.5.8 / Apple HIG), com nome acessível em português e foco
 * visível. Por padrão é apenas o ícone dentro de um `button`; use `asChild`
 * nos primitivos Radix (`<DialogPrimitive.Close asChild>`) ou envolva o
 * componente com eles.
 */
export const CloseButton = React.forwardRef<HTMLButtonElement, CloseButtonProps>(
  ({ label = "Fechar", iconClassName, className, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        // 32 px de área (>= 24 da WCAG 2.5.8 também com mouse) e 44 px no toque.
        "relative inline-grid size-8 min-h-8 min-w-8 shrink-0 place-items-center rounded-md text-muted-foreground",
        "transition-colors hover:bg-accent hover:text-foreground",
        "before:absolute before:-inset-1.5 before:content-[''] sm:before:-inset-0",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        "disabled:cursor-not-allowed disabled:text-muted-foreground hover:disabled:bg-transparent",
        className,
      )}
      {...props}
    >
      <X aria-hidden="true" className={cn("size-5", iconClassName)} />
    </button>
  ),
);
CloseButton.displayName = "CloseButton";
