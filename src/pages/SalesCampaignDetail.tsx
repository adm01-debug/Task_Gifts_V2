import { useState } from "react";
import { useParams } from "react-router-dom";
import { useBreadcrumbLabel } from "@/contexts/BreadcrumbLabelContext";
import { useQueryClient } from "@tanstack/react-query";
import { useSalesCampaign } from "@/hooks/useSalesCampaigns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Check, X, Target, Trophy, TrendingUp, Users, Sparkles, Download } from "lucide-react";
import { UserPlus } from "lucide-react";
import { useRBAC } from "@/hooks/useRBAC";
import { CampaignProgressChart } from "@/components/campaigns/CampaignProgressChart";
import { CampaignImportDialog } from "@/components/campaigns/CampaignImportDialog";
import { CampaignImportHistory } from "@/components/campaigns/CampaignImportHistory";
import { CampaignTeamsPanel } from "@/components/campaigns/CampaignTeamsPanel";
import { CampaignGoalBetPanel } from "@/components/campaigns/CampaignGoalBetPanel";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { BackLink } from "@/components/navigation/BackLink";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PageContainer } from "@/components/navigation/PageContainer";
import { comRegiaoPrincipal } from "@/components/navigation/comRegiaoPrincipal";

function SalesCampaignDetail() {
  const { id } = useParams<{ id: string }>();
  const {
    campaign,
    participants,
    myParticipation,
    isLoading,
    accept,
    decline,
    logProgress,
    isLoggingProgress,
    bulkEnroll,
    isBulkEnrolling,
    isError,
    refetch,
  } = useSalesCampaign(id);
  const { isAdmin, hasRole } = useRBAC();
  const canManageTeams = isAdmin || hasRole("manager");
  const [delta, setDelta] = useState("");
  const [pedindoEnrollar, setPedindoEnrollar] = useState(false);
  const queryClient = useQueryClient();

  /** Revalida campanha, participantes e lotes apos uma importacao. */
  const refetchAll = () => {
    queryClient.invalidateQueries({ queryKey: ["sales-campaign", id] });
    queryClient.invalidateQueries({ queryKey: ["campaign-imports", id] });
  };

  useBreadcrumbLabel(campaign?.name ?? "Campanha");

  if (isLoading) {
    return (
      <PageContainer className="px-4 py-8 space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </PageContainer>
    );
  }

  if (isError) {
    return (
      <PageContainer className="px-4 py-8">
        <ErrorState
          title="Não foi possível carregar a campanha"
          description="Tente novamente. Se o problema continuar, volte para a lista de campanhas."
          onRetry={() => void refetch()}
          homeTo="/campanhas"
          homeLabel="Ver campanhas"
        />
      </PageContainer>
    );
  }

  if (!campaign) {
    return (
      <PageContainer className="px-4 py-8">
        <ErrorState
          variant="not-found"
          title="Campanha não encontrada"
          description="O link pode estar errado ou a campanha foi removida."
          homeTo="/campanhas"
          homeLabel="Ver campanhas"
        />
      </PageContainer>
    );
  }

  const globalPct = campaign.target_global > 0
    ? Math.min(100, Math.round((campaign.progress_global / campaign.target_global) * 100))
    : 0;
  const myPct = myParticipation?.progress_percent ?? 0;

  const handleLogProgress = () => {
    const n = Number(delta);
    if (!n || Number.isNaN(n)) return;
    logProgress({ delta: n });
    setDelta("");
  };

  const handleExportCsv = () => {
    const accepted = participants.filter((p) => p.accepted_at);
    const header = ["Posição", "Nome", "Nível", "Progresso", "Meta", "Percentual", "Concluída em"];
    const escape = (v: unknown) => {
      const s = v == null ? "" : String(v);
      return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = accepted.map((p) => [
      p.rank_position ?? "",
      p.profile?.display_name ?? "Participante",
      p.profile?.level ?? "",
      p.progress,
      p.target_adjusted,
      `${p.progress_percent}%`,
      p.completed_at ? format(new Date(p.completed_at), "dd/MM/yyyy HH:mm", { locale: ptBR }) : "",
    ]);
    const csv = [header, ...rows].map((r) => r.map(escape).join(";")).join("\n");
    // BOM for Excel pt-BR
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeName = campaign.name.replace(/[^a-z0-9]+/gi, "_").toLowerCase();
    a.download = `ranking_${safeName}_${format(new Date(), "yyyyMMdd_HHmm")}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageContainer className="px-4 py-8 pb-24 space-y-6">
        <BackLink to="/campanhas" />

        {/* Hero */}
        <Card className="p-6 relative overflow-hidden bg-gradient-to-br from-primary/10 via-card to-accent/10 border-primary/20">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 text-primary text-xs font-semibold mb-2">
                <Sparkles className="h-3.5 w-3.5" />
                CAMPANHA · {campaign.metric_key.replace("_", " ").toUpperCase()}
              </div>
              <h1 className="text-2xl md:text-3xl font-bold">{campaign.name}</h1>
              {campaign.product_name && (
                <p className="text-muted-foreground mt-1">{campaign.product_name} {campaign.sku ? `· ${campaign.sku}` : ""}</p>
              )}
              {campaign.description && (
                <p className="mt-3 text-sm leading-relaxed max-w-2xl">{campaign.description}</p>
              )}
            </div>
            <Badge variant="outline" className="text-sm">
              {format(new Date(campaign.start_date), "dd MMM", { locale: ptBR })} –{" "}
              {format(new Date(campaign.end_date), "dd MMM yyyy", { locale: ptBR })}
            </Badge>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
            <div>
              <div className="text-xs text-muted-foreground flex items-center gap-1"><Users className="h-3 w-3" />Meta global</div>
              <div className="text-lg font-bold mt-1">{campaign.target_global.toLocaleString("pt-BR")}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground flex items-center gap-1"><Target className="h-3 w-3" />Meta individual</div>
              <div className="text-lg font-bold mt-1">{campaign.target_individual_default.toLocaleString("pt-BR")}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground flex items-center gap-1"><Trophy className="h-3 w-3" />Prêmio</div>
              <div className="text-lg font-bold mt-1">{campaign.xp_reward} XP · {campaign.coin_reward} 🪙</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground flex items-center gap-1"><TrendingUp className="h-3 w-3" />Progresso global</div>
              <div className="text-lg font-bold mt-1">{globalPct}%</div>
            </div>
          </div>

          <div className="mt-4">
            <Progress
              aria-label="Progresso geral da campanha" value={globalPct} className="h-3" />
          </div>
        </Card>

        {/* My participation */}
        <Card className="p-6">
          <h2 className="text-lg font-bold mb-4">Sua meta</h2>

          {!myParticipation || (!myParticipation.accepted_at && !myParticipation.declined_at) ? (
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                Aceite sua meta de <strong>{campaign.target_individual_default.toLocaleString("pt-BR")} {campaign.metric_unit}</strong> e comece a competir.
              </p>
              <div className="flex gap-2">
                <Button onClick={() => accept(undefined)} className="gap-2">
                  <Check className="h-4 w-4" /> Aceitar meta
                </Button>
                <Button variant="outline" onClick={() => decline()} className="gap-2">
                  <X className="h-4 w-4" /> Recusar
                </Button>
              </div>
            </div>
          ) : myParticipation.declined_at ? (
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <p className="text-sm text-muted-foreground">
                Você recusou esta meta. Mudou de ideia?
              </p>
              <Button onClick={() => accept(undefined)} className="gap-2">
                <Check className="h-4 w-4" /> Aceitar agora
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between">
                <div>
                  <div className="text-2xl font-bold">
                    {myParticipation.progress.toLocaleString("pt-BR")}
                    <span className="text-muted-foreground text-base font-normal"> / {myParticipation.target_adjusted.toLocaleString("pt-BR")} {campaign.metric_unit}</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {myParticipation.rank_position ? `Posição #${myParticipation.rank_position}` : "Sem ranking ainda"}
                  </div>
                </div>
                <div className={cn(
                  "text-3xl font-bold",
                  myPct >= 100 ? "text-success" : "text-primary",
                )}>
                  {myPct}%
                </div>
              </div>
              <Progress
              aria-label="Progresso pessoal na campanha" value={myPct} className="h-3" />

              <div className="flex gap-2 pt-2 border-t">
                <Input
                  type="number"
                  aria-label="Novo progresso a registrar"
                  placeholder="Registrar novo progresso (delta)"
                  value={delta}
                  onChange={(e) => setDelta(e.target.value)}
                />
                <Button onClick={handleLogProgress} disabled={isLoggingProgress || !delta}>
                  Registrar
                </Button>
              </div>

              {myParticipation.completed_at && (
                <div className="rounded-lg bg-success/10 border border-success/40 p-4 text-sm">
                  🏆 <strong>Meta concluída!</strong> Você recebeu {myParticipation.xp_earned} XP e {myParticipation.coins_earned} moedas.
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Progress chart */}
        <CampaignProgressChart
          campaignId={campaign.id}
          currentUserId={myParticipation?.user_id ?? null}
          metricUnit={campaign.metric_unit}
          personalTarget={myParticipation?.target_adjusted ?? null}
        />

        {isAdmin && <CampaignImportHistory campaignId={campaign.id} canManage={isAdmin} />}

        {/* Aposta de meta vinculada a esta campanha */}
        <CampaignGoalBetPanel campaignName={campaign.name} />

        {/* Ranking coletivo por equipe */}
        <CampaignTeamsPanel
          campaignId={campaign.id}
          metricUnit={campaign.metric_unit}
          participants={participants}
          canManage={canManageTeams}
          currentUserId={myParticipation?.user_id ?? null}
        />

        {/* Ranking */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
            <h2 className="text-lg font-bold">Ranking</h2>
            <div className="flex gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCsv}
                disabled={participants.filter((p) => p.accepted_at).length === 0}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                Exportar CSV
              </Button>
              {isAdmin && (
              <CampaignImportDialog
                campaignId={campaign.id}
                metricUnit={campaign.metric_unit}
                onApplied={() => refetchAll()}
              />
              )}
              {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPedindoEnrollar(true)}
                disabled={isBulkEnrolling}
                className="gap-2"
              >
                <UserPlus className="h-4 w-4" />
                {isBulkEnrolling ? "Enrollando..." : "Enrollar em massa"}
              </Button>
              )}
            </div>
          </div>
          {(() => {
            const accepted = participants.filter((p) => p.accepted_at);
            const me = accepted.find((p) => p.user_id === myParticipation?.user_id);
            const leader = accepted.find((p) => p.rank_position === 1);
            if (!me || !me.rank_position) return null;
            const gap = leader && leader.user_id !== me.user_id
              ? Math.max(0, leader.progress - me.progress)
              : 0;
            const isLeader = leader?.user_id === me.user_id;
            return (
              <div className="mb-4 rounded-xl border border-primary/30 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-4 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold">
                    #{me.rank_position}
                  </div>
                  <div>
                    <div className="text-sm font-semibold">Sua posição no ranking</div>
                    <div className="text-xs text-muted-foreground">
                      {isLeader
                        ? "Você está na liderança! Mantenha o ritmo."
                        : gap > 0
                          ? `Faltam ${gap.toLocaleString("pt-BR")} ${campaign.metric_unit} para alcançar o líder.`
                          : "Empate técnico com o líder!"}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-primary">{me.progress_percent}%</div>
                  <div className="text-xs text-muted-foreground">
                    {me.progress.toLocaleString("pt-BR")} / {me.target_adjusted.toLocaleString("pt-BR")}
                  </div>
                </div>
              </div>
            );
          })()}
          {participants.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              Ninguém aceitou a meta ainda. Seja o primeiro!
            </p>
          ) : (
            <div className="space-y-2">
              {participants
                .filter((p) => p.accepted_at)
                .map((p) => (
                  <div
                    key={p.id}
                    className={cn(
                      "flex items-center justify-between p-3 rounded-lg border transition-colors",
                      p.user_id === myParticipation?.user_id ? "bg-primary/5 border-primary/30" : "border-border/50",
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 shadow-sm",
                        p.rank_position === 1 ? "bg-gradient-to-br from-medal-ouro to-warning/10 text-warning-strong ring-2 ring-medal-ouro/50" :
                        p.rank_position === 2 ? "bg-gradient-to-br from-slate-200 to-slate-400 text-slate-900 ring-2 ring-slate-300/50" :
                        p.rank_position === 3 ? "bg-gradient-to-br from-medal-bronze to-medal-ouro-forte text-medal-bronze-texto ring-2 ring-warning/40" :
                        "bg-muted text-muted-foreground",
                      )}>
                        {p.rank_position === 1 ? "🥇" :
                         p.rank_position === 2 ? "🥈" :
                         p.rank_position === 3 ? "🥉" :
                         (p.rank_position ?? "-")}
                      </div>
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={p.profile?.avatar_url ?? undefined} alt={p.profile?.display_name ?? "Participante"} />
                        <AvatarFallback>
                          {(p.profile?.display_name ?? "?").slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="text-sm font-medium">
                          {p.user_id === myParticipation?.user_id
                            ? "Você"
                            : p.profile?.display_name ?? "Participante"}
                          {p.profile?.level != null && (
                            <span className="ml-2 text-xs text-muted-foreground">Nv. {p.profile.level}</span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {p.progress.toLocaleString("pt-BR")} / {p.target_adjusted.toLocaleString("pt-BR")}
                        </div>
                      </div>
                    </div>
                    <div className="text-sm font-bold">{p.progress_percent}%</div>
                  </div>
                ))}
            </div>
          )}
        </Card>
      </PageContainer>

        <ConfirmDialog
          open={pedindoEnrollar}
          onOpenChange={setPedindoEnrollar}
          description={campaign.department_id
            ? "Todos os membros do departamento entram na campanha e passam a disputar o ranking."
            : "Todos os usuários da organização entram na campanha e passam a disputar o ranking."}
          title={campaign.department_id ? "Inscrever o departamento inteiro?" : "Inscrever toda a organização?"}
          confirmText="Inscrever"
          cancelText="Cancelar"
          onConfirm={() => { setPedindoEnrollar(false); bulkEnroll(); }}
          onCancel={() => setPedindoEnrollar(false)}
          loading={isBulkEnrolling}
        />
  </>
  );
}

export default comRegiaoPrincipal(SalesCampaignDetail);
