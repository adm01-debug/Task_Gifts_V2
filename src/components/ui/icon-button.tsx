import * as React from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Botão só de ícone. O `label` é obrigatório porque é ele que dá o nome
 * acessível: quem usa leitor de tela ouve "Excluir trilha Vendas Q4", não
 * "botão". O mesmo texto aparece como tooltip no desktop.
 */
export type IconButtonProps = Omit<ButtonProps, "aria-label" | "children" | "size"> & {
  label: string;
  icon: React.ReactNode;
  /** Onde o tooltip aparece em relação ao botão. */
  tooltipSide?: React.ComponentProps<typeof TooltipContent>["side"];
  /** Esconder o tooltip (barra de ferramentas densa no celular). */
  hideTooltip?: boolean;
};

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      label,
      icon,
      tooltipSide = "top",
      hideTooltip = false,
      title,
      className,
      variant = "ghost",
      ...props
    },
    ref,
  ) => {
    const botao = (
      <Button
        ref={ref}
        type={props.type ?? "button"}
        variant={variant}
        size="icon"
        aria-label={label}
        title={hideTooltip ? title : undefined}
        className={cn("[&_svg]:size-4", className)}
        {...props}
      >
        <span aria-hidden="true" className="contents">
          {icon}
        </span>
      </Button>
    );

    if (hideTooltip) return botao;

    return (
      <Tooltip>
        <TooltipTrigger asChild>{botao}</TooltipTrigger>
        <TooltipContent side={tooltipSide}>{label}</TooltipContent>
      </Tooltip>
    );
  },
);
IconButton.displayName = "IconButton";
