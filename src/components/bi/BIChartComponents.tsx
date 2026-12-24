import { motion } from "framer-motion";
import { StatCard } from "@/components/ui/stat-card";

/**
 * E092 do PLANO-150: o KPICard tinha desenho proprio (valor em 24 px, icone em
 * 20 px, recuo de 16 px) enquanto o resto do sistema usava outros cinco. O
 * desenho agora vem de `ui/stat-card`; o nome e as props ficam iguais para
 * nao obrigar as telas a mudar.
 */
export interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  trend?: number;
  target?: number;
  current?: number;
}

export const KPICard = ({ title, value, subtitle, icon, trend, target, current }: KPICardProps) => {
  const progresso = target && current !== undefined
    ? {
        value: (current / target) * 100,
        label: `Meta: ${target}`,
        detail: `${Math.round((current / target) * 100)}%`,
      }
    : undefined;

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="h-full">
      <StatCard
        label={title}
        value={value}
        hint={subtitle}
        icon={icon}
        progress={progresso}
        trend={trend === undefined ? undefined : { value: `${trend >= 0 ? "+" : ""}${trend}%`, tone: trend >= 0 ? "positive" : "negative" }}
        className="h-full"
      />
    </motion.div>
  );
};

export const CustomTooltip = ({ active, payload, label }: { 
  active?: boolean; 
  payload?: Array<{ name: string; value: number | string; color?: string }>;
  label?: string;
}) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-popover/95 backdrop-blur-sm border border-border rounded-lg p-3 shadow-lg">
        <p className="font-medium text-foreground mb-1">{label}</p>
        {payload.map((entry, index: number) => (
          <div key={index} className="flex items-center gap-2 text-sm">
            <div 
              className="w-2 h-2 rounded-full" 
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground">{entry.name}:</span>
            <span className="font-medium text-foreground">
              {typeof entry.value === 'number' ? entry.value.toLocaleString('pt-BR') : entry.value}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

/** Paleta unica dos graficos: ver src/hooks/useChartColors.ts. */
export { CHART_COLORS } from "@/hooks/useChartColors";
