import { motion } from "framer-motion";
import { Activity, Zap, Trophy, Star, CheckCircle } from "lucide-react";

interface FeedStatsBarProps {
  stats: {
    total: number;
    xpGained: number;
    levelUps: number;
    kudos: number;
    quests: number;
  };
}

const items = [
  { key: "total", icon: Activity, color: "text-primary", label: "Total" },
  { key: "xpGained", icon: Zap, color: "text-warning-strong", label: "Ganhos de XP" },
  { key: "levelUps", icon: Trophy, color: "text-primary", label: "Subidas de nível" },
  { key: "kudos", icon: Star, color: "text-warning-strong", label: "Kudos" },
  { key: "quests", icon: CheckCircle, color: "text-success", label: "Missões" },
] as const;

export function FeedStatsBar({ stats }: FeedStatsBarProps) {
  return (
    <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
      {items.map((item, i) => (
        <motion.li
          key={item.key}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }}
          className="flex items-center gap-1.5"
        >
          <item.icon className={`h-4 w-4 shrink-0 ${item.color}`} aria-hidden="true" />
          <span className="text-bloco tabular-nums">{stats[item.key]}</span>
          <span className="text-caption text-muted-foreground">{item.label}</span>
        </motion.li>
      ))}
    </ul>
  );
}
