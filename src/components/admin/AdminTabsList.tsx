import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  LayoutDashboard, TrendingUp, Users, Building2, AlertTriangle, History,
  Trophy, Target, BarChart3, MessageSquare, Megaphone, PartyPopper,
  Heart, Briefcase, Grid3X3, FileText, Gauge, Globe, Shield, Key, Palette, Coins, Bell,
  Send, ListChecks, Award,
} from "lucide-react";

const tabs = [
  { value: "overview", label: "Visão geral", icon: LayoutDashboard },
  { value: "metrics", label: "Métricas", icon: TrendingUp },
  { value: "economy", label: "Economia", icon: Coins },
  { value: "users", label: "Usuários", icon: Users },
  { value: "departments", label: "Departamentos", icon: Building2 },
  { value: "organization", label: "Organização", icon: Palette },
  { value: "alerts", label: "Alertas sistema", icon: AlertTriangle },
  { value: "pdi-alerts", label: "Alertas PDI", icon: AlertTriangle },
  { value: "history", label: "Histórico", icon: History },
  { value: "leagues", label: "Ligas", icon: Trophy },
  { value: "goals", label: "Metas", icon: Target },
  { value: "surveys", label: "Pesquisas", icon: BarChart3 },
  { value: "feedback", label: "Feedback", icon: MessageSquare },
  { value: "announcements", label: "Anúncios", icon: Megaphone },
  { value: "celebrations", label: "Celebrações", icon: PartyPopper },
  { value: "mood", label: "Humor", icon: Heart },
  { value: "positions", label: "Cargos", icon: Briefcase },
  { value: "ninebox", label: "Matriz 9-Box", icon: Grid3X3 },
  { value: "pdi", label: "PDI", icon: FileText },
  { value: "enps", label: "eNPS", icon: Gauge },
  { value: "ip-whitelist", label: "IPs permitidos", icon: Globe },
  { value: "badges", label: "Badges e títulos", icon: Award },
  { value: "notificacoes", label: "Notificações", icon: Bell },
  { value: "mensagens", label: "Mensagens", icon: Send },
  { value: "tarefas", label: "Tarefas", icon: ListChecks },
  { value: "rbac", label: "Permissões", icon: Shield },
  { value: "password-reset", label: "Redefinir senha", icon: Key },
] as const;

export function AdminTabsList() {
  return (
    <TabsList className="bg-muted/50 mb-6">
      {tabs.map((tab) => (
        <TabsTrigger key={tab.value} value={tab.value} className="gap-2">
          <tab.icon className="h-4 w-4" />
          {tab.label}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}
