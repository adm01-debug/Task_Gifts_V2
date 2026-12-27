import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, TrendingUp, Target, Crown, Shield, Clock, CheckCircle2, XCircle, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCriticalPositions, useSuccessionPlan, useSuccessionHealth } from "@/hooks/useSuccession";
import { CriticalPosition } from "@/services/successionService";
import { PositionsList } from "@/components/succession/PositionsList";
import { SuccessionPlanDetails } from "@/components/succession/SuccessionPlanDetails";

const getRiskColor = (risk: string) => {
  switch (risk) {
    case "critical": return "text-destructive bg-destructive/10";
    case "at_risk": case "high": return "text-warning-strong bg-warning/10";
    case "medium": return "text-warning-strong bg-warning/10";
    default: return "text-success bg-success/10";
  }
};

const getRiskIcon = (risk: string) => {
  switch (risk) {
    case "critical": return <XCircle className="h-4 w-4" />;
    case "at_risk": case "high": return <AlertTriangle className="h-4 w-4" />;
    case "medium": return <Clock className="h-4 w-4" />;
    default: return <CheckCircle2 className="h-4 w-4" />;
  }
};

const getReadinessColor = (readiness: string) => {
  switch (readiness) {
    case "ready_now": return "bg-success/10";
    case "ready_1_year": return "bg-blue-500";
    case "ready_2_years": return "bg-warning/10";
    default: return "bg-gray-500";
  }
};

const getReadinessLabel = (readiness: string) => {
  switch (readiness) {
    case "ready_now": return "Pronto Agora";
    case "ready_1_year": return "1 Ano";
    case "ready_2_years": return "2 Anos";
    default: return "Em desenvolvimento";
  }
};

export function SuccessionPanel() {
  const { data: criticalPositions, isLoading: loadingPositions } = useCriticalPositions();
  const { data: healthData, isLoading: loadingHealth } = useSuccessionHealth();
  const [posicaoDoPlano, setPosicaoDoPlano] = useState<string | null>(null);
  const { data: plan, isLoading: loadingPlan, isError: erroDoPlano, refetch: recarregarPlano } =
    useSuccessionPlan(posicaoDoPlano);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const handleViewPlan = (position: CriticalPosition) => {
    setPosicaoDoPlano(position.id);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => { setIsDialogOpen(false); setPosicaoDoPlano(null); };

  if (loadingPositions || loadingHealth) {
    return (<div className="space-y-4"><Skeleton className="h-32 w-full" /><Skeleton className="h-64 w-full" /></div>);
  }

  const uncoveredPositions = healthData ? healthData.totalPositions - healthData.coveredPositions : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: "Posições críticas", value: healthData?.criticalPositions || 0, icon: Briefcase, cardClass: "from-primary/10 to-primary/5", iconBgClass: "bg-primary/20", iconClass: "text-primary" },
          { label: "Cobertas", value: healthData?.coveredPositions || 0, icon: Shield, cardClass: "from-success/10 to-success/5", iconBgClass: "bg-success/20", iconClass: "text-success" },
          { label: "Descobertas", value: uncoveredPositions, icon: AlertTriangle, cardClass: "from-destructive/10 to-destructive/5", iconBgClass: "bg-destructive/20", iconClass: "text-destructive" },
          { label: "Bench strength", value: `${healthData?.benchStrength || 0}%`, icon: TrendingUp, cardClass: "from-warning/10 to-warning/5", iconBgClass: "bg-warning/20", iconClass: "text-warning-strong" },
        ].map((stat) => (
          <Card key={stat.label} className={`bg-gradient-to-br ${stat.cardClass}`}>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${stat.iconBgClass}`}>
                  <stat.icon className={`h-5 w-5 ${stat.iconClass}`} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className="text-2xl font-bold">{stat.value}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Crown className="h-5 w-5 text-primary" />Posições críticas e planos de sucessão</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="all">
            <TabsList className="mb-4">
              <TabsTrigger value="all">Todas</TabsTrigger>
              <TabsTrigger value="critical">Críticas</TabsTrigger>
              <TabsTrigger value="uncovered">Descobertas</TabsTrigger>
            </TabsList>
            <TabsContent value="all">
              <PositionsList positions={criticalPositions || []} onViewPlan={handleViewPlan} getRiskColor={getRiskColor} getRiskIcon={getRiskIcon} />
            </TabsContent>
            <TabsContent value="critical">
              <PositionsList positions={(criticalPositions || []).filter(p => p.riskLevel === "critical" || p.importance === "critical")} onViewPlan={handleViewPlan} getRiskColor={getRiskColor} getRiskIcon={getRiskIcon} />
            </TabsContent>
            <TabsContent value="uncovered">
              <PositionsList positions={(criticalPositions || []).filter(p => p.successorCount === 0)} onViewPlan={handleViewPlan} getRiskColor={getRiskColor} getRiskIcon={getRiskIcon} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={handleCloseDialog}>
        <DialogContent aria-describedby={undefined} size="lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Target className="h-5 w-5 text-primary" />Plano de sucessão</DialogTitle>
          </DialogHeader>
          {loadingPlan ? (
            <div className="space-y-4 p-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-40 w-full" /></div>
          ) : erroDoPlano ? (
            <div className="space-y-3 p-4">
              <p className="text-sm text-muted-foreground">
                Não foi possível carregar o plano deste cargo.
              </p>
              <Button variant="outline" className="min-h-11" onClick={() => recarregarPlano()}>
                Tentar novamente
              </Button>
            </div>
          ) : plan ? (
            <SuccessionPlanDetails plan={plan} getReadinessColor={getReadinessColor} getReadinessLabel={getReadinessLabel} />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
