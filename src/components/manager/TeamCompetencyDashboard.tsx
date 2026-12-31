import { GraficoAcessivel } from "@/components/ui/dados-do-grafico";
import { EmptyState } from "@/components/ui/empty-state";
import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell,
} from "recharts";
import {
  Users, AlertTriangle, TrendingUp, TrendingDown, Target,
  ChevronDown, ChevronUp, BookOpen, Sparkles, } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { competencyService, CompetencyData } from "@/services/competencyService";
import { useAllTeamMembers } from "@/hooks/useAdminUsers";
import { useProfiles } from "@/hooks/useProfiles";
import { invokeEdgeSafe } from "@/lib/requestId";
import { CompetencyRecommendationsDialog, type RecommendationsResponse } from "./CompetencyRecommendationsDialog";
import { EnviarAlertasDeCompetencia } from "./EnviarAlertasDeCompetencia";
import { Spinner } from "@/components/ui/spinner";
import { getErrorMessage } from "@/lib/errorMessages";

interface TeamMemberCompetency {
  userId: string; displayName: string; level: number;
  competencies: CompetencyData[]; avgScore: number; gaps: string[]; strengths: string[];
}

const COMPETENCY_COLORS: Record<string, string> = {
  "Conhecimento Técnico": "hsl(var(--primary))", "Resolução de Problemas": "hsl(265, 89%, 66%)",
  "Colaboração": "hsl(142, 71%, 45%)", "Disciplina": "hsl(38, 92%, 50%)",
  "Liderança": "hsl(330, 81%, 60%)", "Comunicação": "hsl(199, 89%, 48%)",
};
const getCompetencyColor = (area: string) => COMPETENCY_COLORS[area] || "hsl(var(--muted-foreground))";

export function TeamCompetencyDashboard() {
  const [expandedMembers, setExpandedMembers] = useState<Set<string>>(new Set());
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [selectedMemberForRecs, setSelectedMemberForRecs] = useState<TeamMemberCompetency | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationsResponse | null>(null);

  // A fonte era `profilesService.getTopByLevel(20)`: os 20 maiores níveis da
  // organização inteira, sem filtro. O painel se chama "equipe", então a lista
  // vem de `team_members` (quem foi de fato cadastrado como membro) cruzada com
  // os perfis já em cache pelo ManagerDashboard.
  const { data: memberships = [], isLoading: loadingMemberships } = useAllTeamMembers();
  const { data: allProfiles = [], isLoading: loadingProfiles } = useProfiles();
  const teamMembers = useMemo(() => {
    const idsDosMembros = new Set(memberships.map((membro) => membro.user_id));
    return allProfiles.filter((perfil) => idsDosMembros.has(perfil.id));
  }, [memberships, allProfiles]);
  const loadingMembers = loadingMemberships || loadingProfiles;

  const { data: teamCompetencies, isLoading: loadingCompetencies } = useQuery({
    queryKey: ["team-competencies", teamMembers?.map(m => m.id)],
    queryFn: async () => {
      if (!teamMembers?.length) return [];
      // Era `for (const member of teamMembers) await getUserCompetencies(id)`:
      // 5 consultas por membro, uma esperando a outra — time de 40 pessoas dava
      // 200 ida-e-volta encadeados e ~20 s de skeleton em 4G. Agora sao 5
      // consultas no total, independente do tamanho do time.
      const porUsuario = await competencyService.getCompetenciesForUsers(
        teamMembers.map((member) => member.id),
      );
      return teamMembers.map((member) => {
        const competencies = porUsuario.get(member.id) ?? [];
        const avgScore = competencies.length
          ? competencies.reduce((acc, c) => acc + c.value, 0) / competencies.length
          : 0;
        return {
          userId: member.id, displayName: member.display_name || "Usuário",
          level: member.level, competencies, avgScore: Math.round(avgScore),
          gaps: competencies.filter(c => c.value < 40).map(c => c.area),
          strengths: competencies.filter(c => c.value >= 70).map(c => c.area),
        };
      });
    },
    enabled: !!teamMembers?.length,
  });

  const recommendationsMutation = useMutation({
    mutationFn: async (userId: string) => {
      // Era um fetch direto com `Bearer ${session?.access_token}`: com a sessão
      // ainda carregando ou expirada, ia "Bearer undefined" e a edge devolvia
      // 401, que caía no erro genérico "Erro ao buscar recomendações".
      // invokeEdgeSafe renova/usa o token do cliente, respeita a allowlist de
      // funções deployadas e traduz 401/429/402 em mensagem PT-BR.
      const { data, error } = await invokeEdgeSafe<RecommendationsResponse>("trail-recommendations", {
        body: { userId },
      });
      if (error) throw new Error(error.message);
      if (!data) throw new Error("A IA não devolveu recomendações.");
      return data;
    },
    onSuccess: (data) => {
      setRecommendations(data);
      setShowRecommendations(true);
      // A edge devolve 200 com a reserva heuristica quando o provedor de IA falha;
      // sem o aviso o gestor le a lista como se fosse analise do modelo.
      if (data.source === "heuristica") {
        toast.info("A IA está indisponível: sugestões geradas pelas regras locais.");
      }
    },
    onError: (error) => { toast.error(error instanceof Error ? getErrorMessage(error) : "Erro ao buscar recomendações"); },
  });

  const handleGetRecommendations = (member: TeamMemberCompetency) => {
    setSelectedMemberForRecs(member); setRecommendations(null); recommendationsMutation.mutate(member.userId);
  };

  const teamStats = useMemo(() => {
    if (!teamCompetencies?.length) return null;
    const competencyAggregates: Record<string, { total: number; count: number }> = {};
    let membersWithGaps = 0;
    teamCompetencies.forEach((member) => {
      if (member.gaps.length > 0) membersWithGaps++;
      member.competencies.forEach((c) => {
        if (!competencyAggregates[c.area]) competencyAggregates[c.area] = { total: 0, count: 0 };
        competencyAggregates[c.area].total += c.value; competencyAggregates[c.area].count++;
      });
    });
    const teamAverage = Object.entries(competencyAggregates).map(([area, data]) => ({ area, value: Math.round(data.total / data.count), maxValue: 100 }));
    return {
      teamAverage, teamStrengths: teamAverage.filter(c => c.value >= 60).sort((a, b) => b.value - a.value),
      teamGaps: teamAverage.filter(c => c.value < 50).sort((a, b) => a.value - b.value),
      membersWithGaps, totalMembers: teamCompetencies.length,
      avgTeamScore: Math.round(teamAverage.reduce((acc, c) => acc + c.value, 0) / teamAverage.length),
    };
  }, [teamCompetencies]);

  const toggleMember = (userId: string) => { 
    setExpandedMembers(prev => { 
      const next = new Set(prev); 
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next; 
    }); 
  };

  if (loadingMembers || loadingCompetencies) return <div className="space-y-6"><div className="grid grid-cols-1 md:grid-cols-3 gap-4">{[1, 2, 3].map(i => <Skeleton key={i} className="h-32" />)}</div><Skeleton className="h-80" /></div>;
  if (!teamStats || !teamCompetencies?.length) return <Card className="bg-card/50 border-border/50"><EmptyState icon={Users} title="Nenhum dado disponível" description="O painel aparece quando houver colaboradores vinculados à equipe." /></Card>;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { icon: Target, color: "bg-primary/20", textColor: "text-primary", value: `${teamStats.avgTeamScore}%`, label: "Média da equipe" },
          { icon: TrendingUp, color: "bg-success/10", textColor: "text-success", value: teamStats.teamStrengths.length, label: "Competências fortes" },
          { icon: AlertTriangle, color: "bg-warning/10", textColor: "text-warning-strong", value: teamStats.teamGaps.length, label: "Gaps identificados" },
          { icon: Users, color: "bg-destructive/10", textColor: "text-destructive", value: teamStats.membersWithGaps, label: "Membros com gaps" },
        ].map((stat, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <Card className="p-4 bg-card/50 border-border/50"><div className="flex items-center gap-3"><div className={`p-2 rounded-lg ${stat.color}`}><stat.icon className={`w-5 h-5 ${stat.textColor}`} /></div><div><p className="text-2xl font-bold text-foreground">{stat.value}</p><p className="text-xs text-muted-foreground">{stat.label}</p></div></div></Card>
          </motion.div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }}>
          <Card className="p-6 bg-card/50 border-border/50"><h3 className="text-lg font-semibold text-foreground mb-4">Radar de competências</h3><div className="h-[300px]"><GraficoAcessivel titulo="Radar de competências" dados={teamStats.teamAverage} rotulo="area" series={[{ chave: "value", nome: "Média" }]}><ResponsiveContainer width="100%" height="100%"><RadarChart accessibilityLayer data={teamStats.teamAverage}><PolarGrid stroke="hsl(var(--border))" /><PolarAngleAxis dataKey="area" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} /><PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} /><Radar name="Média" dataKey="value" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.4} strokeWidth={2} /></RadarChart></ResponsiveContainer></GraficoAcessivel></div></Card>
        </motion.div>
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }}>
          <Card className="p-6 bg-card/50 border-border/50"><h3 className="text-lg font-semibold text-foreground mb-4">Distribuição por competência</h3><div className="h-[300px]"><GraficoAcessivel titulo="Distribuição por competência" dados={teamStats.teamAverage} rotulo="area" series={[{ chave: "value", nome: "Média" }]}><ResponsiveContainer width="100%" height="100%"><BarChart accessibilityLayer data={teamStats.teamAverage} layout="vertical"><CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" /><XAxis type="number" domain={[0, 100]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} /><YAxis type="category" dataKey="area" width={120} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} /><Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px" }} /><Bar dataKey="value" radius={[0, 4, 4, 0]}>{teamStats.teamAverage.map((entry, index) => <Cell key={`cell-${index}`} fill={getCompetencyColor(entry.area)} />)}</Bar></BarChart></ResponsiveContainer></GraficoAcessivel></div></Card>
        </motion.div>
      </div>

      {/* Gaps Alert */}
      {teamStats.teamGaps.length > 0 && (
        <Card className="p-4 bg-warning/10 border-warning/40"><div className="flex items-start gap-3"><AlertTriangle className="w-5 h-5 text-warning-strong mt-0.5" /><div className="flex-1"><h4 className="font-semibold text-warning-strong">Gaps de competência</h4><div className="flex flex-wrap gap-2 mt-3">{teamStats.teamGaps.map(gap => <Badge key={gap.area} variant="outline" className="border-warning/40 text-warning-strong">{gap.area}: {gap.value}%</Badge>)}</div></div>
          <Button variant="outline" size="sm" className="border-warning/40 text-warning-strong" onClick={() => { const m = [...teamCompetencies].sort((a, b) => b.gaps.length - a.gaps.length)[0]; if (m) handleGetRecommendations(m); }} disabled={recommendationsMutation.isPending}>{recommendationsMutation.isPending ? <Spinner className="w-4 h-4" /> : <Sparkles className="w-4 h-4 mr-2" />}Sugerir Trilhas IA</Button>
        </div></Card>
      )}

      {/* Individual Analysis */}
      <Card className="p-6 bg-card/50 border-border/50">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-lg font-semibold text-foreground">Análise individual</h3>
          <EnviarAlertasDeCompetencia />
        </div>
        <div className="space-y-3">
          {teamCompetencies.sort((a, b) => a.avgScore - b.avgScore).map((member, index) => (
            <motion.div key={member.userId} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.05 }}>
              <Collapsible open={expandedMembers.has(member.userId)} onOpenChange={() => toggleMember(member.userId)}>
                <Card className="p-4 bg-card/30 border-border/30 hover:border-primary/30 transition-colors">
                  <CollapsibleTrigger className="w-full">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center text-primary-foreground font-bold text-sm">{member.displayName.slice(0, 2).toUpperCase()}</div>
                        <div className="text-left"><h4 className="font-medium text-foreground">{member.displayName}</h4><p className="text-xs text-muted-foreground">Nível {member.level}</p></div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="hidden md:flex items-center gap-2">
                          {member.gaps.length > 0 && <Badge variant="outline" className="border-warning/40 text-warning-strong text-xs">{member.gaps.length} gap{member.gaps.length > 1 ? "s" : ""}</Badge>}
                          {member.strengths.length > 0 && <Badge variant="outline" className="border-success/40 text-success text-xs">{member.strengths.length} forte{member.strengths.length > 1 ? "s" : ""}</Badge>}
                        </div>
                        <div className="flex items-center gap-2 min-w-[120px]"><Progress
            aria-label="Progresso: Análise individual" value={member.avgScore} className="h-2 flex-1" /><span className="text-sm font-medium w-10 text-right">{member.avgScore}%</span></div>
                        {expandedMembers.has(member.userId) ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                      </div>
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="mt-4 pt-4 border-t border-border/30 grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">{member.competencies.map(c => <div key={c.area} className="flex items-center gap-2"><span className="w-6 text-center">{c.icon}</span><span className="text-sm text-muted-foreground flex-1 truncate">{c.area}</span><Progress aria-label="Progresso: Análise individual" value={c.value} className="h-2 w-24" /><span className={`text-xs font-medium w-8 text-right ${c.value < 40 ? "text-destructive" : c.value >= 70 ? "text-success" : "text-foreground"}`}>{c.value}%</span></div>)}</div>
                      <div className="space-y-3">
                        {member.gaps.length > 0 && <div><p className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><TrendingDown className="w-3 h-3 text-destructive" />Áreas para desenvolvimento</p><div className="flex flex-wrap gap-1">{member.gaps.map(gap => <Badge key={gap} variant="destructive" className="text-xs">{gap}</Badge>)}</div></div>}
                        {member.strengths.length > 0 && <div><p className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><TrendingUp className="w-3 h-3 text-success" />Pontos fortes</p><div className="flex flex-wrap gap-1">{member.strengths.map(s => <Badge key={s} variant="outline" className="text-xs border-success/40 text-success">{s}</Badge>)}</div></div>}
                        {member.gaps.length > 0 && <Button size="sm" variant="outline" className="mt-3 border-primary/30 text-primary hover:bg-primary/10" onClick={(e) => { e.stopPropagation(); handleGetRecommendations(member); }} disabled={recommendationsMutation.isPending}>{recommendationsMutation.isPending && selectedMemberForRecs?.userId === member.userId ? <Spinner className="w-4 h-4" /> : <Sparkles className="w-4 h-4 mr-2" />}Recomendar Trilhas</Button>}
                      </div>
                    </div>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            </motion.div>
          ))}
        </div>
      </Card>

      <CompetencyRecommendationsDialog open={showRecommendations} onOpenChange={setShowRecommendations} memberName={selectedMemberForRecs?.displayName || ""} isLoading={recommendationsMutation.isPending} recommendations={recommendations} />
    </div>
  );
}
