import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PROFILE_SAFE_COLUMNS, profilesService } from "@/services/profilesService";
import { Zap, Flame, Star, Target, Edit2 } from "lucide-react";
import { RankingBadge } from "@/components/RankingBadge";
import { AvatarPreview } from "@/components/AvatarPreview";
import { ProfileAvatarSection } from "@/components/ProfileAvatarSection";
import { ProfileKudosSection } from "@/components/ProfileKudosSection";
import { CompetencyRadar } from "@/components/CompetencyRadar";
import { CertificationsPanel } from "@/components/CertificationsPanel";
import { SoundSettingsCard } from "@/components/SoundSettingsCard";
import { AccessibilitySettings } from "@/components/accessibility/AccessibilitySettings";
import { PushNotificationToggle } from "@/components/PushNotificationToggle";
import { PushNotificationGlobalToggle } from "@/components/PushNotificationGlobalToggle";
import { NotificationQuietHoursCard } from "@/components/NotificationQuietHoursCard";
import { MyDemographicValuesCard } from "@/components/profile/MyDemographicValuesCard";
import { PushNotificationHistory } from "@/components/PushNotificationHistory";
import { PushSyncHistory } from "@/components/push/PushSyncHistory";
import { PushDeviceList } from "@/components/push/PushDeviceList";
import { CampaignNotificationPreferences } from "@/components/CampaignNotificationPreferences";
import { SurveyNotificationPreferences } from "@/components/SurveyNotificationPreferences";
import { InAppNotificationToggle } from "@/components/InAppNotificationToggle";
import { GameNotificationPreferences } from "@/components/GameNotificationPreferences";
import { ExecutiveReportPreferenceToggle } from "@/components/ExecutiveReportPreferenceToggle";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import { SkeletonCard, SkeletonProfileHeader, SkeletonStatCard } from "@/components/ui/skeleton";
import { TwoFactorSetup } from "@/components/auth/TwoFactorSetup";
import { PasskeysPanel } from "@/components/security/PasskeysPanel";
import { MyNineBoxWidget } from "@/components/MyNineBoxWidget";
import { MyDevelopmentPlanWidget } from "@/components/MyDevelopmentPlanWidget";
import { ProfileActivityTimeline } from "@/components/profile/ProfileActivityTimeline";
import { ProfileAchievements } from "@/components/profile/ProfileAchievements";
import { MyCampaignBadgeCard } from "@/components/campaigns/MyCampaignBadgeCard";
import { PerfilDeOutraPessoa } from "@/components/profile/PerfilDeOutraPessoa";
import { logger } from "@/services/loggingService";
import { useAvatarConfig } from "@/hooks/useAvatar";
import { useUserRank } from "@/hooks/useUserRank";
import { useScrollHeader } from "@/hooks/useScrollHeader";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { SEOHead } from "@/components/SEOHead";
import { useSEO } from "@/hooks/useSEO";
import { formatNumber } from "@/lib/format";
 import { PageShell } from "@/components/navigation";
 import { MobilePageLayout } from "@/components/mobile/MobilePageLayout";
import { levelProgress } from "@/lib/levels";
import { User, Settings } from "lucide-react";
import { BackLink } from "@/components/navigation/BackLink";
import { useBreadcrumbLabel } from "@/contexts/BreadcrumbLabelContext";
import { AppShellSkeleton } from "@/components/navigation/AppShellSkeleton";

/** Rotulo "Perfil de X" no breadcrumb e no titulo da aba. */
function BreadcrumbLabelPerfilVisitado() {
  const [searchParams] = useSearchParams();
  const id = searchParams.get("user");
  const { data } = useQuery({
    queryKey: ["profile-publico", id],
    queryFn: () => profilesService.getById(id as string),
    enabled: !!id,
  });
  useBreadcrumbLabel(data?.display_name ? `Perfil de ${data.display_name}` : "Perfil");
  return null;
}

interface ProfileData {
  id: string;
  display_name: string;
  avatar_url: string | null;
  level: number;
  xp: number;
  coins: number;
  streak: number;
  best_streak: number;
  quests_completed: number;
  created_at: string;
}

const Profile = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // `/profile?user=<id>` e o perfil de outra pessoa, aberto pela busca global.
  const [searchParams] = useSearchParams();
  const perfilVisitado = searchParams.get("user");
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const { data: rankData } = useUserRank();
  const { data: avatarConfig } = useAvatarConfig(user?.id);
  const isScrolled = useScrollHeader(10);
  const seoConfig = useSEO();

  useEffect(() => {
    if (!loading && !user) { navigate("/auth"); return; }
    if (user) fetchProfile();
  }, [user, loading, navigate]);

  // Push de "dispositivo removido" aponta para /profile#dispositivos; o hash
  // so pode ser rolado depois que o perfil sai do estado de carregamento.
  useEffect(() => {
    if (loading || loadingProfile || !location.hash) return;
    const alvo = document.getElementById(location.hash.slice(1));
    alvo?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [loading, loadingProfile, location.hash]);

  const fetchProfile = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select(PROFILE_SAFE_COLUMNS)
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw error;
      if (data) setProfile(data as ProfileData);
    } catch (err: unknown) {
      logger.apiError('Profile load', err, 'Profile');
      toast.error("Erro ao carregar perfil");
    } finally {
      setLoadingProfile(false);
    }
  };

  const progress = levelProgress(profile?.xp ?? 0, profile?.level ?? 1);
  const currentLevelXP = progress.inLevel;
  const xpProgress = progress.percent;

  const saveDisplayName = async () => {
    if (!user || !profile) return;
    const trimmed = nameDraft.trim();
    if (!trimmed || trimmed === profile.display_name) {
      setEditingName(false);
      setNameDraft("");
      return;
    }
    setSavingName(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: trimmed })
        .eq("id", user.id);
      if (error) throw error;
      setProfile({ ...profile, display_name: trimmed });
      toast.success("Nome atualizado");
      // Só fecha a edição quando salvou: em erro o texto digitado continua na
      // tela para o usuário tentar de novo, em vez de sumir sem gravar.
      setEditingName(false);
      setNameDraft("");
    } catch (err) {
      logger.apiError("Profile update name", err, "Profile");
      toast.error("Erro ao atualizar nome");
    } finally {
      setSavingName(false);
    }
  };

  // Cabecalho/sidebar ja vem do AppShell: o esqueleto fica so no conteudo,
  // dentro do PageShell, para o titulo aparecer no primeiro quadro.
  if (loading || loadingProfile) {
    return (
      <PageShell title="Perfil" hideHeader>
        <div className="container max-w-4xl mx-auto px-4 md:px-6 py-4 md:py-8 space-y-6">
          <SkeletonProfileHeader />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonStatCard key={i} />
            ))}
          </div>
          <SkeletonCard className="h-48" />
        </div>
      </PageShell>
    );
  }

  const stats = [
    { icon: Zap, label: "XP total", value: formatNumber(profile?.xp) || "0", color: "success" },
    { icon: Flame, label: "Streak atual", value: `${profile?.streak || 0} dias`, color: "primary" },
    { icon: Star, label: "Coins", value: formatNumber(profile?.coins) || "0", color: "warning" },
    { icon: Target, label: "Quests", value: formatNumber(profile?.quests_completed) || "0", color: "secondary" },
  ];

   if (perfilVisitado) {
     return (
       <PageShell title="Perfil" hideHeader>
         <MobilePageLayout title="Perfil" icon={User}>
           <BreadcrumbLabelPerfilVisitado />
           <div className="container max-w-4xl mx-auto px-4 md:px-6 py-4 md:py-8 space-y-6 relative z-10">
             <BackLink />
             <PerfilDeOutraPessoa userId={perfilVisitado} />
           </div>
         </MobilePageLayout>
       </PageShell>
     );
   }

   return (
     <PageShell title="Perfil" hideHeader>
       <MobilePageLayout
         title="Meu perfil"
         icon={User}
         headerActions={
           <Button
             variant="ghost"
             size="icon"
             className="rounded-xl"
             onClick={() => navigate("/security-dashboard")}
             aria-label="Configurações de segurança"
           >
             <Settings className="w-5 h-5" />
           </Button>
         }
       >
         <SEOHead title={seoConfig.title} description={seoConfig.description} keywords={seoConfig.keywords} />
         <div className="fixed inset-0 pointer-events-none overflow-hidden">
           <motion.div className="absolute w-[500px] h-[500px] rounded-full opacity-10 blur-[100px]" style={{ background: "radial-gradient(circle, hsl(24 95% 55%) 0%, transparent 70%)", top: "5%", right: "10%" }} animate={{ x: [0, 30, 0], y: [0, -20, 0] }} transition={{ duration: 15, repeat: Infinity }} />
         </div>
 
         <div className="container max-w-4xl mx-auto px-4 md:px-6 py-4 md:py-8 space-y-8 relative z-10">
        {/* Profile Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="relative">
          <div className="glass rounded-3xl p-8 border border-border">
            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="relative group">
                <AvatarPreview userId={user?.id || ""} userLevel={profile?.level || 1} userStreak={profile?.streak || 0} displayName={profile?.display_name || "Jogador"} size="xl" showEffects={true} onClick={() => setAvatarOpen(true)} />
                {rankData?.rank && <div className="absolute -top-2 -left-2"><RankingBadge rank={rankData.rank} size="md" /></div>}
              </div>
              <div className="flex-1 text-center md:text-left">
                <div className="flex items-center justify-center md:justify-start gap-2 mb-1">
                  {editingName ? (
                    <Input
                      autoFocus
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onBlur={saveDisplayName}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveDisplayName();
                        if (e.key === "Escape") { setEditingName(false); setNameDraft(""); }
                      }}
                      disabled={savingName}
                      className="text-2xl font-bold h-10 max-w-xs"
                      maxLength={60}
                    />
                  ) : (
                    <>
                      <h2 className="text-2xl font-bold">{profile?.display_name || "Jogador"}</h2>
                      <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }} onClick={() => { setNameDraft(profile?.display_name || ""); setEditingName(true); }} className="p-1 rounded hover:bg-muted" aria-label="Editar nome">
                        <Edit2 className="w-4 h-4 text-muted-foreground" />
                      </motion.button>
                    </>
                  )}
                </div>
                <p className="text-muted-foreground mb-4">{user?.email}</p>
                <div className="max-w-md">
                  <div className="flex justify-between text-sm mb-2"><span className="text-muted-foreground">Nível {profile?.level || 1}</span><span className="text-xp font-semibold">{formatNumber(currentLevelXP)} / {formatNumber(progress.needed)} XP</span></div>
                  <div className="h-3 rounded-full bg-muted overflow-hidden" role="progressbar" aria-label={`XP do nível ${profile?.level || 1}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(xpProgress)} aria-valuetext={`${formatNumber(currentLevelXP)} de ${formatNumber(progress.needed)} XP, ${Math.round(xpProgress)}%`}><motion.div initial={{ width: 0 }} animate={{ width: `${xpProgress}%` }} transition={{ duration: 1, delay: 0.3 }} className="h-full xp-bar rounded-full" /></div>
                </div>
              </div>
              <div className="text-center">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-streak/20 to-streak/5 border border-streak/30 flex flex-col items-center justify-center glow-primary"><Flame className="w-6 h-6 text-streak streak-fire mb-1" /><span className="text-lg font-bold text-streak">{profile?.best_streak || 0}</span></div>
                <p className="text-xs text-muted-foreground mt-2">Melhor streak</p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Stats */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map((stat, i) => (
            <motion.div key={stat.label} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 + i * 0.1 }} whileHover={{ y: -4 }}
              className={`p-4 rounded-2xl border border-border bg-card ${stat.color === "success" ? "hover:border-success/50" : stat.color === "primary" ? "hover:border-primary/50" : stat.color === "warning" ? "hover:border-warning/50" : "hover:border-secondary/50"} transition-all duration-200`}>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${stat.color === "success" ? "bg-success/20 text-success" : stat.color === "primary" ? "bg-primary/20 text-primary" : stat.color === "warning" ? "bg-warning/20 text-warning-strong" : "bg-secondary/20 text-secondary"}`}><stat.icon className="w-5 h-5" /></div>
              <p className="text-2xl font-bold mb-1">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </motion.div>
          ))}
        </motion.div>

        {user?.id && profile && <SectionErrorBoundary sectionName="Coleção de Avatar"><ProfileAvatarSection userId={user.id} userLevel={profile.level} userStreak={profile.streak} userCoins={profile.coins} displayName={profile.display_name || "Jogador"} /></SectionErrorBoundary>}
        <SectionErrorBoundary sectionName="Metas de Campanha"><MyCampaignBadgeCard /></SectionErrorBoundary>
        <SectionErrorBoundary sectionName="Conquistas"><ProfileAchievements /></SectionErrorBoundary>
        <SectionErrorBoundary sectionName="Competências"><CompetencyRadar /></SectionErrorBoundary>
        <SectionErrorBoundary sectionName="Certificações"><CertificationsPanel /></SectionErrorBoundary>
        <SectionErrorBoundary sectionName="Kudos"><ProfileKudosSection userId={user?.id as string} /></SectionErrorBoundary>
        <SectionErrorBoundary sectionName="9-Box"><MyNineBoxWidget /></SectionErrorBoundary>
        <SectionErrorBoundary sectionName="PDI"><MyDevelopmentPlanWidget /></SectionErrorBoundary>
        <ProfileActivityTimeline userId={user?.id as string} />
        <SectionErrorBoundary sectionName="Segurança"><TwoFactorSetup /></SectionErrorBoundary>
        <SectionErrorBoundary sectionName="Passkeys"><PasskeysPanel /></SectionErrorBoundary>
        <SoundSettingsCard />
        <div id="acessibilidade" className="scroll-mt-24">
          <SectionErrorBoundary sectionName="Acessibilidade"><AccessibilitySettings /></SectionErrorBoundary>
        </div>
        <PushNotificationToggle />
                <SectionErrorBoundary sectionName="Push global"><PushNotificationGlobalToggle /></SectionErrorBoundary>
        <SectionErrorBoundary sectionName="Perfil demográfico"><MyDemographicValuesCard /></SectionErrorBoundary>
        <SectionErrorBoundary sectionName="Horario de silencio"><NotificationQuietHoursCard /></SectionErrorBoundary>
        <div id="dispositivos" className="scroll-mt-24">
          <SectionErrorBoundary sectionName="Dispositivos"><PushDeviceList /></SectionErrorBoundary>
        </div>
        <SectionErrorBoundary sectionName="Sincronizações"><PushSyncHistory /></SectionErrorBoundary>
        <SectionErrorBoundary sectionName="Histórico de Push"><PushNotificationHistory /></SectionErrorBoundary>
        <InAppNotificationToggle />
        <SurveyNotificationPreferences />
        <CampaignNotificationPreferences />
        <SectionErrorBoundary sectionName="Notificações dos Jogos"><GameNotificationPreferences /></SectionErrorBoundary>
        <ExecutiveReportPreferenceToggle />
         </div>
       </MobilePageLayout>
     </PageShell>
   );
};

export default Profile;
