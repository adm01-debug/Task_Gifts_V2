import * as React from "react";
import { TrendingDown, TrendingUp } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

/**
 * E092 do PLANO-150: o mesmo numero com rotulo existia em 16 copias espalhadas
 * pelo sistema (Metric, Stat, Kpi, StatCard, MetricCard, KPICard, MiniStat e
 * StatBox), com valor em 18, 20, 24 ou 30 px e recuo de 8 a 24 px. Este e' o
 * unico desenho: valor em `text-metrica` (28/32, etapa E063), rotulo em
 * `text-caption` e icone de 16 px sobre `bg-primary/10`.
 *
 * O que muda de tela para tela vem por prop — tom do icone, variacao (`trend`),
 * barra de meta (`progress`), texto de apoio (`hint`, `subValue`) e rodape
 * livre (`footer`), onde cada tela continua pendurando o que e' so dela
 * (sparkline, contagem de alertas).
 */

export type TomDoIndicador = "neutral" | "primary" | "success" | "warning" | "danger";

export type VariacaoDoIndicador = {
  /** Texto ja formatado ("+12%"). */
  value: string;
  /** `positive` pinta de verde, `negative` de vermelho, `neutral` de cinza. */
  tone?: "positive" | "negative" | "neutral";
  /** Legenda para leitor de tela, quando o sinal nao basta. */
  title?: string;
};

export type ProgressoDoIndicador = {
  /** De 0 a 100. Acima de 100 a barra para cheia, o numero continua real. */
  value: number;
  label?: string;
  /** Texto a direita da barra (ex.: "72%"). */
  detail?: string;
};

export interface StatCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title" | "color"> {
  label: string;
  value: React.ReactNode;
  /** Icone ja dimensionado pela tela ou componente (Lucide ou node). */
  icon?: React.ReactNode;
  /** Cor do icone para as telas que passam a cor da serie; o padrao e' laranja. */
  iconColor?: string;
  hint?: string;
  subValue?: string;
  trend?: VariacaoDoIndicador;
  progress?: ProgressoDoIndicador;
  /** Troca o numero por bloco cinza (primeira carga). */
  loading?: boolean;
  /** Rodape livre, abaixo da barra de meta. */
  footer?: React.ReactNode;
  /** Tom da moldura — usado quando o numero precisa avisar (ex.: meta estourada). */
  tone?: TomDoIndicador;
  /** Animacao de entrada; as telas em lista passam o indice. */
  delay?: number;
  /**
   * `cartao` (padrao) e' o indicador em destaque; `plano` e' o mesmo dado
   * dentro de um bloco compacto (listas, dialogos e relatorios densos).
   */
  variant?: "cartao" | "plano";
}

const MOLDURA_POR_TOM: Record<TomDoIndicador, string> = {
  neutral: "",
  primary: "border-primary/40",
  success: "border-success/40 bg-success/10",
  warning: "border-warning/50 bg-warning/15",
  danger: "border-destructive/40 bg-destructive/5",
};

const ICONE_POR_TOM: Record<TomDoIndicador, string> = {
  neutral: "bg-muted/40 text-muted-foreground",
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/15 text-warning-strong",
  danger: "bg-destructive/10 text-destructive",
};

const MOLDURA_DA_VARIACAO: Record<NonNullable<VariacaoDoIndicador["tone"]>, "success" | "danger" | "neutral"> = {
  positive: "success",
  negative: "danger",
  neutral: "neutral",
};

const ICONE_DA_VARIACAO = {
  positive: TrendingUp,
  negative: TrendingDown,
  neutral: undefined,
} as const;

/** Icone de 16 px: o desenho pede o mesmo peso em todas as copias. */
function IconeDoIndicador({ children, className }: { children: React.ReactNode; className?: string }) {
  if (React.isValidElement<{ className?: string }>(children)) {
    return React.cloneElement(children, {
      className: cn("h-4 w-4", className, children.props.className),
    });
  }
  return <span className={cn("flex h-4 w-4 items-center justify-center", className)}>{children}</span>;
}

const StatCard = React.forwardRef<HTMLDivElement, StatCardProps>(function StatCard(
  {
    label,
    value,
    icon,
    iconColor,
    hint,
    subValue,
    trend,
    progress,
    loading = false,
    footer,
    tone = "neutral",
    delay,
    variant = "cartao",
    className,
    style,
    ...props
  },
  ref,
) {
  const animacao = delay === undefined ? undefined : { animationDelay: `${delay}s` };

  const variacao = trend && (
    <Badge
      variant={MOLDURA_DA_VARIACAO[trend.tone ?? "neutral"]}
      icon={ICONE_DA_VARIACAO[trend.tone ?? "neutral"]}
      title={trend.title}
      className="text-caption"
    >
      {trend.value}
    </Badge>
  );

  return (
    <Card
      ref={ref}
      variant={variant === "plano" ? "ghost" : "subtle"}
      data-indicador
      className={cn(
        "relative overflow-hidden",
        variant === "plano" ? "border border-border/60 bg-background/60 p-3" : "p-4",
        delay !== undefined && "animate-in fade-in-0 slide-in-from-bottom-2 duration-300 fill-mode-both",
        MOLDURA_POR_TOM[tone],
        className,
      )}
      style={{ ...animacao, ...style }}
      {...props}
    >
      {(icon || variacao) && (
        <div className="mb-3 flex items-start justify-between gap-2">
          {icon ? (
            <span
              className={cn("rounded-sm p-2", iconColor ? undefined : ICONE_POR_TOM[tone])}
              style={iconColor ? { backgroundColor: `${iconColor}20`, color: iconColor } : undefined}
            >
              <IconeDoIndicador>{icon}</IconeDoIndicador>
            </span>
          ) : (
            <span />
          )}
          {variacao}
        </div>
      )}

      {loading ? (
        <div className="space-y-2" aria-hidden>
          <div className="h-8 w-20 animate-pulse rounded-sm bg-muted" />
          <div className="h-4 w-24 animate-pulse rounded-sm bg-muted" />
        </div>
      ) : (
        <div className="space-y-0.5">
          <p className="text-metrica tabular-nums text-card-foreground">{value}</p>
          {subValue && <p className="text-corpo text-muted-foreground">{subValue}</p>}
          <p className="text-caption text-muted-foreground">{label}</p>
          {hint && <p className="text-caption text-muted-foreground">{hint}</p>}
        </div>
      )}

      {progress && (
        <div className="mt-3 space-y-1">
          {(progress.label || progress.detail) && (
            <div className="flex justify-between gap-2 text-caption text-muted-foreground">
              <span>{progress.label}</span>
              <span className="tabular-nums">{progress.detail}</span>
            </div>
          )}
          <Progress
            aria-label={progress.label ? `Progresso de ${progress.label}` : `Progresso de ${label}`}
            value={Math.max(0, Math.min(100, progress.value))}
            className="h-1.5"
          />
        </div>
      )}

      {footer}
    </Card>
  );
});

StatCard.displayName = "StatCard";

export { StatCard };