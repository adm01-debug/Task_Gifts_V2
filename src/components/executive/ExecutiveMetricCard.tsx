import { motion } from "framer-motion";
import { StatCard, type TomDoIndicador } from "@/components/ui/stat-card";
import { formatNumber } from "@/lib/format";

/**
 * E092 do PLANO-150: o MetricCard dos relatorios executivos era a copia com
 * valor em 30 px e icone verde/amarelo conforme a meta. O desenho agora vem de
 * `ui/stat-card`; a regra de "bateu a meta" continua aqui, porque e' de
 * negocio, nao de desenho. Quando a metrica e' inversa (quanto menor melhor),
 * a comparacao se inverte.
 */
interface MetricCardProps {
  title: string;
  value: number | null;
  target: number;
  unit?: string;
  prefix?: string;
  trend?: number | null;
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
  inverse?: boolean;
  loading?: boolean;
}

export function MetricCard({
  title, value, target, unit = "", prefix = "", trend, icon: Icon, description, inverse = false, loading = false,
}: MetricCardProps) {
  const hasValue = value !== null;
  const isOnTarget = hasValue && (inverse ? value <= target : value >= target);
  const progresso = hasValue
    ? (inverse
      ? Math.min(100, (target / Math.max(value, 0.1)) * 100)
      : Math.min(100, (value / Math.max(target, 1)) * 100))
    : 0;

  const tom: TomDoIndicador = hasValue ? (isOnTarget ? "success" : "warning") : "neutral";

  const texto = hasValue
    ? `${prefix}${typeof value === "number" && value >= 1000 ? value.toLocaleString("pt-BR") : value}${unit}`
    : "Não disponível";

  const temVariacao = trend !== undefined && trend !== null;
  const subiu = temVariacao && (trend >= 0) !== inverse;

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="h-full">
      <StatCard
        label={title}
        value={texto}
        hint={description}
        icon={<Icon />}
        tone={tom}
        loading={loading}
        progress={hasValue ? { value: progresso, label: `Meta: ${prefix}${formatNumber(target)}${unit}` } : undefined}
        trend={
          temVariacao
            ? {
                value: `${Math.abs(trend)}%`,
                tone: subiu ? "positive" : "negative",
                title: subiu ? "Melhorou em relação ao período anterior" : "Piorou em relação ao período anterior",
              }
            : undefined
        }
        className="h-full"
      />
    </motion.div>
  );
}
