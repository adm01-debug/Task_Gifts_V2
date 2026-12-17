import { motion } from "framer-motion";
import { Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { larguraDaBarra, maiorContagem } from "@/lib/barrasProporcionais";

interface ActivityItem {
  category: string;
  label: string;
  count: number;
  color: string;
}

interface ActivityByTypeCardProps {
  activityByType: ActivityItem[];
}

export function ActivityByTypeCard({ activityByType }: ActivityByTypeCardProps) {
  // `Math.max(...[])` devolve -Infinity e `0 / 0` vira NaN% (barra invisivel).
  const maxCount = maiorContagem(activityByType);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
    >
      <Card className="border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            Atividade por categoria
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {activityByType.length === 0 && (
            <EmptyState
              icon={Activity}
              title="Sem atividade registrada"
              description="Nenhum evento no período selecionado."
              compact
            />
          )}
          {activityByType.map((item, index) => (
            <motion.div
              key={item.category}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 + index * 0.05 }}
              className="flex items-center gap-4"
            >
              <div
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium">{item.label}</span>
                  <span className="text-sm text-muted-foreground">{item.count}</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: item.color }}
                    initial={{ width: 0 }}
                    animate={{ width: larguraDaBarra(item.count, maxCount) }}
                    transition={{ delay: 0.5 + index * 0.05, duration: 0.5 }}
                  />
                </div>
              </div>
            </motion.div>
          ))}
        </CardContent>
      </Card>
    </motion.div>
  );
}
