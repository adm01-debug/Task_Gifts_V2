import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";

import { cn } from "@/lib/utils";

type ProgressRadixProps = React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>;

interface ProgressProps extends Omit<ProgressRadixProps, "value"> {
  /** Percentual de 0 a 100. Fora do intervalo e limitado; ausente vira indeterminado. */
  value?: number | null;
  /**
   * Nome do progresso lido pelo leitor de tela ("Progresso da trilha").
   * Obrigatorio: sem ele o Radix nao anuncia o que esta sendo medido.
   */
  "aria-label": string;
  /** Mostra o numero ao lado da barra, para nao depender so do comprimento. */
  showValue?: boolean;
  /** Texto do valor quando nao e so porcentagem (ex.: "3 de 5"). */
  valueText?: string;
}

/**
 * Barra de progresso unica do app.
 *
 * - `value` vai para o Root (o Radix calcula `aria-valuenow`); antes so o
 *   Indicator recebia `value` e a barra ficava indeterminada para leitores.
 * - Trilho neutro (`bg-muted`): o azul de marca no trilho deixava o fundo mais
 *   forte que o proprio progresso.
 */
const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  ProgressProps
>(({ className, value, showValue = false, valueText, ...props }, ref) => {
  const temValor = typeof value === "number" && Number.isFinite(value);
  const limitado = temValor ? Math.min(100, Math.max(0, value)) : null;
  const texto = temValor && limitado !== null
    ? valueText ?? `${Math.round(limitado)}%`
    : undefined;

  const barra = (
    <ProgressPrimitive.Root
      ref={ref}
      value={limitado ?? null}
      max={100}
      // Sem isso o leitor anuncia so a porcentagem ("64"); com o texto que a
      // tela ja mostra ("320 de 500 XP"), ele diz o mesmo que os olhos leem.
      aria-valuetext={texto}
      className={cn(
        "relative h-2.5 w-full overflow-hidden rounded-full bg-muted",
        className,
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        className="h-full w-full flex-1 bg-primary transition-transform motion-reduce:transition-none"
        style={{ transform: `translateX(-${100 - (limitado ?? 0)}%)` }}
      />
    </ProgressPrimitive.Root>
  );

  if (!showValue) return barra;

  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">{barra}</div>
      <span className="shrink-0 text-caption tabular-nums text-muted-foreground">
        {texto}
      </span>
    </div>
  );
});
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };
