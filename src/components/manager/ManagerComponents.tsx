import { motion } from "framer-motion";
import { useState } from "react";
import { TrendingUp, TrendingDown, AlertTriangle, ChevronRight, Flame } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { XP_PER_LEVEL } from "@/lib/levels";
import { formatNumber } from "@/lib/format";

export interface TeamMember {
  id: string;
  name: string;
  avatar: string;
  level: number;
  xp: number;
  xpToNext: number;
  questsCompleted: number;
  questsTotal: number;
  /** Atribuições de quests ativas do usuário; null quando nenhuma foi atribuída. */
  questsAssigned: number | null;
  streak: number;
  lastActive: string;
  trend: "up" | "down" | "same";
  riskLevel: "low" | "medium" | "high";
  department: string;
}

export const StatCard = ({ icon: Icon, label, value, change, changeType, color, delay }: {
  icon: React.ElementType; label: string; value: string; change?: string; changeType?: "positive" | "negative" | "neutral"; color: string; delay: number;
}) => (
  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.4 }}>
    <Card className="p-4 bg-card/50 backdrop-blur-sm border-border/50 hover:border-primary/30 transition-all duration-300">
      <div className="flex items-start justify-between">
        <div className="p-2 rounded-lg" style={{ backgroundColor: `${color}20` }}><Icon className="w-5 h-5" style={{ color }} /></div>
        {change && <div className={`flex items-center gap-1 text-xs ${changeType === "positive" ? "text-success" : changeType === "negative" ? "text-destructive" : "text-muted-foreground"}`}>
          {changeType === "positive" ? <TrendingUp className="w-3 h-3" /> : changeType === "negative" ? <TrendingDown className="w-3 h-3" /> : null}{change}
        </div>}
      </div>
      <div className="mt-3"><p className="text-2xl font-bold text-foreground">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div>
    </Card>
  </motion.div>
);

export const TeamMemberRow = ({ member, index }: { member: TeamMember; index: number }) => {
  const semAtribuicao = member.questsAssigned === null;
  const progressPercent = semAtribuicao
    ? 0
    : Math.min(100, (member.questsCompleted / Math.max(member.questsTotal, 1)) * 100);
  return (
    <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.1, duration: 0.3 }} whileHover={{ scale: 1.01, x: 4 }} className="group">
      <Card className="p-4 bg-card/30 backdrop-blur-sm border-border/30 hover:border-primary/40 hover:bg-card/50 transition-all duration-300 cursor-pointer">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center text-primary-foreground font-bold">{member.avatar}</div>
            <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-background ${member.riskLevel === "low" ? "bg-success/10" : member.riskLevel === "medium" ? "bg-warning/10" : "bg-destructive/10"}`} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-foreground truncate">{member.name}</h4>
              <Badge variant="outline" className="text-xs">Lv.{member.level}</Badge>
              {member.trend === "up" && <TrendingUp className="w-4 h-4 text-success" />}
              {member.trend === "down" && <TrendingDown className="w-4 h-4 text-destructive" />}
            </div>
            <p className="text-xs text-muted-foreground">{member.department} • Ativo: {member.lastActive}</p>
            <div className="mt-2 flex items-center gap-2"><Progress
            aria-label="Missões concluídas pelo membro da equipe" value={progressPercent} className="h-1.5 flex-1" /><span className="text-xs text-muted-foreground whitespace-nowrap">{semAtribuicao ? "sem quests atribuídas" : `${member.questsCompleted}/${member.questsTotal}`}</span></div>
          </div>
          <div className="hidden md:flex items-center gap-6">
            <div className="text-center"><div className="flex items-center gap-1 text-warning-strong"><Flame className="w-4 h-4" /><span className="font-bold">{member.streak}</span></div><p className="text-xs text-muted-foreground">Streak</p></div>
            <div className="text-center"><p className="font-bold text-foreground">{formatNumber(member.xp)}</p><p className="text-xs text-muted-foreground">XP total</p></div>
          </div>
          <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
        </div>
      </Card>
    </motion.div>
  );
};

export const DepartmentCard = ({ department, members, index }: { department: { id: string; name: string; color: string | null }; members: TeamMember[]; index: number }) => {
  const deptMembers = members.filter(m => m.department === department.name);
  const comAtribuicao = deptMembers.filter(m => m.questsAssigned !== null);
  const avgProgress = comAtribuicao.length > 0
    ? Math.round(comAtribuicao.reduce((acc, m) => acc + Math.min(100, (m.questsCompleted / Math.max(m.questsTotal, 1)) * 100), 0) / comAtribuicao.length)
    : null;
  const completionRate = deptMembers.length > 0 ? Math.round(deptMembers.filter(m => m.riskLevel === "low").length / deptMembers.length * 100) : 0;

  return (
    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: index * 0.1, duration: 0.3 }} whileHover={{ scale: 1.02, y: -2 }}>
      <Card className="p-4 bg-card/40 backdrop-blur-sm border-border/40 hover:border-primary/40 transition-all duration-300 cursor-pointer" style={{ borderLeftColor: department.color || "#6366f1", borderLeftWidth: 3 }}>
        <div className="flex items-center justify-between mb-3">
          <h4 className="font-semibold text-foreground">{department.name}</h4>
          <Badge variant="secondary" className="text-xs" style={{ backgroundColor: `${department.color || "#6366f1"}20`, color: department.color || "#6366f1" }}>{deptMembers.length} membros</Badge>
        </div>
        <div className="space-y-3">
          <div><div className="flex justify-between text-xs mb-1"><span className="text-muted-foreground">Progresso médio</span><span className="text-foreground font-medium">{avgProgress === null ? "—" : `${avgProgress}%`}</span></div><Progress
            aria-label="Progresso: XP total" value={avgProgress ?? 0} className="h-2" /></div>
          <div className="flex items-center justify-between pt-2 border-t border-border/30"><span className="text-xs text-muted-foreground">Taxa de conclusão</span><span className="text-sm font-bold" style={{ color: department.color || "#6366f1" }}>{completionRate}%</span></div>
        </div>
      </Card>
    </motion.div>
  );
};

export const AtRiskAlert = ({ members }: { members: TeamMember[] }) => {
  const [detalhesAbertos, setDetalhesAbertos] = useState(false);
  const atRiskMembers = members.filter(m => m.riskLevel === "high");
  if (atRiskMembers.length === 0) return null;

  return (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
      <Card className="p-4 bg-destructive/10 border-destructive/40 backdrop-blur-sm">
        <div className="flex flex-wrap items-start gap-3">
          <div className="p-2 rounded-lg bg-destructive/10"><AlertTriangle className="w-5 h-5 text-destructive" /></div>
          <div className="min-w-0 flex-1 basis-56">
            <h4 className="font-semibold text-destructive">Atenção necessária</h4>
            <p className="text-sm text-muted-foreground mt-1">{atRiskMembers.length} membro{atRiskMembers.length > 1 ? "s" : ""} com baixo engajamento nos últimos 7 dias</p>
            <div className="flex flex-wrap gap-2 mt-2">{atRiskMembers.slice(0, 5).map(member => <Badge key={member.id} variant="outline" className="max-w-[12rem] truncate border-destructive/40 text-destructive" title={member.name}>{member.name}</Badge>)}{atRiskMembers.length > 5 && <Badge variant="outline" className="border-destructive/40 text-destructive">+{atRiskMembers.length - 5} pessoas</Badge>}</div>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="w-full border-destructive/40 text-destructive hover:bg-destructive/10 sm:w-auto"
            onClick={() => setDetalhesAbertos(true)}
            aria-label="Ver detalhes dos membros em risco"
          >
            Ver detalhes
          </Button>
        </div>
      </Card>

      <Dialog open={detalhesAbertos} onOpenChange={setDetalhesAbertos}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Membros em risco alto</DialogTitle>
            <DialogDescription>
              {atRiskMembers.length} colaborador{atRiskMembers.length > 1 ? "es" : ""} com baixo engajamento nos últimos 7 dias. Priorize 1:1 e redistribua quests.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {atRiskMembers.map(member => (
              <div key={member.id} className="p-4 rounded-lg border border-destructive/30 bg-destructive/5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-destructive/20 text-destructive font-bold flex items-center justify-center shrink-0">{member.avatar}</span>
                    <span className="font-medium truncate">{member.name}</span>
                  </div>
                  <Badge variant="outline" className="text-xs shrink-0">Lv.{member.level}</Badge>
                </div>
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-caption">
                  <div><dt className="text-muted-foreground">XP</dt><dd className="font-semibold">{formatNumber(member.xp)}</dd></div>
                  <div><dt className="text-muted-foreground">Streak</dt><dd className="font-semibold">{member.streak} dia{member.streak === 1 ? "" : "s"}</dd></div>
                  <div><dt className="text-muted-foreground">Quests</dt><dd className="font-semibold">{member.questsCompleted}/{member.questsAssigned === null ? "—" : member.questsTotal}</dd></div>
                  <div><dt className="text-muted-foreground">Última atividade</dt><dd className="font-semibold">{member.lastActive}</dd></div>
                </dl>
                <div className="text-caption text-muted-foreground">Departamento: {member.department}</div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export const calculateXpToNext = (): number => XP_PER_LEVEL;
/** Dias desde o acesso; null quando não há data válida. */
export const diasDesdeAcesso = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return null;
  return Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24));
};

export interface RiscoInput {
  streak: number;
  /** last_access_at do perfil (preferir) ou updated_at como fallback. */
  lastAccessAt: string | null | undefined;
  /** hire_date; quem entrou há menos de 7 dias é "novo", não risco alto. */
  hireDate?: string | null;
}

export const calculateRiskLevel = ({ streak, lastAccessAt, hireDate }: RiscoInput): "low" | "medium" | "high" => {
  const diasAcesso = diasDesdeAcesso(lastAccessAt);
  const diasDeCasa = diasDesdeAcesso(hireDate);
  if (diasDeCasa !== null && diasDeCasa < 7) return "low";
  if (diasAcesso === null) return "medium";
  if (diasAcesso > 7 || (streak === 0 && diasAcesso > 7)) return "high";
  if (diasAcesso > 3 || streak < 3) return "medium";
  return "low";
};
export const calculateTrend = (streak: number, questsCompleted: number): "up" | "down" | "same" => {
  if (streak >= 5 && questsCompleted > 10) return "up";
  if (streak === 0) return "down";
  return "same";
};
