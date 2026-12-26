import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, ChevronRight } from "lucide-react";
import { CriticalPosition } from "@/services/successionService";
import { EmptyState } from "@/components/ui/empty-state";

interface PositionsListProps {
  positions: CriticalPosition[];
  onViewPlan: (position: CriticalPosition) => void;
  getRiskColor: (risk: string) => string;
  getRiskIcon: (risk: string) => React.ReactNode;
}

export function PositionsList({ positions, onViewPlan, getRiskColor, getRiskIcon }: PositionsListProps) {
  if (positions.length === 0) {
    return (
      <EmptyState
        compact
        icon={Users}
        title="Nenhuma posição crítica mapeada"
        description="Marque as posições críticas do organograma para acompanhar o risco de sucessão."
      />
    );
  }

  return (
    <ScrollArea className="h-[400px]">
      <div className="space-y-3">
        {positions.map((position) => (
          // O Card e so a moldura (uma `div` pura, sem role/tabIndex/onKeyDown):
          // com o onClick nele, abrir o plano de sucessao so funcionava com
          // mouse e nao havia nada focavel dentro do cartao. O botao de verdade
          // fica por dentro e cobre o cartao inteiro. WCAG 2.1.1 e 4.1.2.
          <Card key={position.id} className="hover:shadow-md transition-shadow">
            <button
              type="button"
              onClick={() => onViewPlan(position)}
              aria-label={`Ver plano de sucessao de ${position.title}`}
              className="w-full text-left cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`p-2 rounded-lg ${getRiskColor(position.riskLevel)}`}>
                    {getRiskIcon(position.riskLevel)}
                  </div>
                  <div>
                    <h4 className="font-semibold">{position.title}</h4>
                    <p className="text-sm text-muted-foreground">
                      {position.department || "Sem departamento"} • {position.currentHolder?.name || "Vago"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-sm font-medium">
                      {position.successorCount} sucessor{position.successorCount !== 1 ? "es" : ""}
                    </p>
                    <Badge variant="outline" className={getRiskColor(position.riskLevel)}>
                      {position.riskLevel === "critical" ? "Crítico" :
                       position.riskLevel === "at_risk" ? "Em Risco" :
                       position.riskLevel === "covered" ? "Coberto" : "Médio"}
                    </Badge>
                  </div>
                  <ChevronRight aria-hidden="true" className="h-5 w-5 text-muted-foreground" />
                </div>
              </div>
            </CardContent>
            </button>
          </Card>
        ))}
      </div>
    </ScrollArea>
  );
}
