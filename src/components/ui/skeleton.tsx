import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef } from "react";

export const skeletonVariants = cva(
  "rounded-md animate-pulse",
  {
    variants: {
      variant: {
        default: "bg-muted/40",
        shimmer: "bg-gradient-to-r from-muted/30 via-muted/60 to-muted/30 bg-[length:400%_100%] animate-shimmer",
        glow: "bg-muted/30 relative overflow-hidden after:absolute after:inset-0 after:bg-gradient-to-r after:from-transparent after:via-primary/20 after:to-transparent after:animate-shimmer shadow-primary/5",
        subtle: "bg-muted/20",
        card: "bg-card/40 border border-white/5 shadow-xs backdrop-blur-sm",
        tactic: "bg-gradient-to-br from-white/10 to-white/5 border border-white/10 backdrop-blur-md shadow-[0_0_15px_rgba(255,255,255,0.05)]",
        elite: "bg-gradient-to-br from-primary/15 via-primary/5 to-transparent border border-primary/20 shadow-[0_0_20px_rgba(var(--primary-rgb),0.1)] backdrop-blur-xl",
      },
      shape: {
        default: "rounded-md",
        circle: "rounded-full",
        square: "rounded-none",
        pill: "rounded-full",
        card: "rounded-2xl",
<<<<<<< HEAD
        module: "rounded-3xl",      },
=======
        module: "rounded-3xl",
      },
>>>>>>> 9e610d7c (feat(design): E076 - camadas de sobreposicao com nome)
    },
    defaultVariants: {
      variant: "default",
      shape: "default",
    },
  }
);

export interface SkeletonProps 
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof skeletonVariants> {}

export function Skeleton({ className, variant, shape, ...props }: SkeletonProps) {
  return (
    <div 
      className={cn(skeletonVariants({ variant, shape }), className)} 
      {...props} 
    />
  );
}

// Pre-built skeleton components for common patterns

interface SkeletonTextProps extends SkeletonProps {
  lines?: number;
  lastLineWidth?: string;
}

export function SkeletonText({ 
  lines = 3, 
  lastLineWidth = "60%", 
  className, 
  ...props 
}: SkeletonTextProps) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          variant="shimmer"
          className="h-4"
          style={{ 
            width: i === lines - 1 ? lastLineWidth : "100%" 
          }}
          {...props}
        />
      ))}
    </div>
  );
}

export function SkeletonAvatar({ className, ...props }: SkeletonProps) {
  return (
    <Skeleton
      variant="shimmer"
      shape="circle"
      className={cn("h-10 w-10", className)}
      {...props}
    />
  );
}

export function SkeletonCard({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("p-4 rounded-xl border border-border bg-card space-y-4", className)} {...props}>
      <div className="flex items-center gap-3">
        <SkeletonAvatar />
        <div className="flex-1 space-y-2">
          <Skeleton variant="shimmer" className="h-4 w-32" />
          <Skeleton variant="shimmer" className="h-3 w-24" />
        </div>
      </div>
      <SkeletonText lines={2} />
    </div>
  );
}

export function SkeletonStatCard({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("p-4 rounded-2xl border border-border bg-card", className)} {...props}>
      <div className="flex items-start justify-between mb-3">
        <Skeleton variant="glow" shape="card" className="h-10 w-10" />
        <Skeleton variant="shimmer" shape="pill" className="h-5 w-16" />
      </div>
      <Skeleton variant="shimmer" className="h-4 w-20 mb-2" />
      <Skeleton variant="shimmer" className="h-8 w-28" />
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 4, className, ...props }: SkeletonProps & { rows?: number; cols?: number }) {
  return (
    <div className={cn("rounded-xl border border-border overflow-hidden", className)} {...props}>
      {/* Header */}
      <div className="flex gap-4 p-4 bg-muted/30 border-b border-border">
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} variant="shimmer" className="h-4 flex-1" />
        ))}
      </div>
      {/* Rows */}
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div 
          key={rowIndex} 
          className="flex gap-4 p-4 border-b border-border last:border-b-0"
        >
          {Array.from({ length: cols }).map((_, colIndex) => (
            <Skeleton 
              key={colIndex} 
              variant="shimmer" 
              className="h-4 flex-1" 
              style={{ 
                animationDelay: `${(rowIndex * cols + colIndex) * 50}ms` 
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonList({ items = 5, className, ...props }: SkeletonProps & { items?: number }) {
  return (
    <div className={cn("space-y-3", className)} {...props}>
      {Array.from({ length: items }).map((_, i) => (
        <div 
          key={i} 
          className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card"
          style={{ animationDelay: `${i * 100}ms` }}
        >
          <SkeletonAvatar className="h-8 w-8" />
          <div className="flex-1 space-y-1.5">
            <Skeleton variant="shimmer" className="h-4 w-3/4" />
            <Skeleton variant="shimmer" className="h-3 w-1/2" />
          </div>
          <Skeleton variant="shimmer" shape="pill" className="h-6 w-16" />
        </div>
      ))}
    </div>
  );
}

// Pre-computed heights for consistent rendering
const CHART_BAR_HEIGHTS = [65, 42, 88, 35, 72, 55, 80];

export function SkeletonChart({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("p-4 rounded-xl border border-border bg-card", className)} {...props}>
      <div className="flex items-center justify-between mb-4">
        <Skeleton variant="shimmer" className="h-5 w-32" />
        <Skeleton variant="shimmer" shape="pill" className="h-8 w-24" />
      </div>
      <div className="flex items-end gap-2 h-40">
        {CHART_BAR_HEIGHTS.map((height, i) => (
          <Skeleton 
            key={i}
            variant="glow"
            className="flex-1 rounded-t-md"
            style={{ 
              height: `${height}%`,
              animationDelay: `${i * 100}ms`
            }}
          />
        ))}
      </div>
    </div>
  );
}

export * from "./skeletons/gamificacao";
export * from "./skeletons/catalogo";
