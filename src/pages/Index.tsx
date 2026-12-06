// Core & Libs
import { useState, useCallback, useEffect } from "react";

 // Components
 import { AppSidebar } from "@/components/AppSidebar";
import { MobileDrawer } from "@/components/MobileDrawer";
import { StatsGrid, QuickActions } from "@/components/StatsGrid";
import { AchievementContainer, useAchievements } from "@/components/AchievementSystem";
import { OnboardingWidget } from "@/components/onboarding/OnboardingWidget";
import { SeasonalEventBanner } from "@/components/SeasonalEventBanner";
import { DashboardHeader, DashboardLeftColumn, DashboardRightColumn, DashboardFooter } from "@/components/dashboard";
 import { SectionWrapper } from "@/components/PageWrapper";
 import { SEOHead } from "@/components/SEOHead";
import { PageShell } from "@/components/navigation";

// Hooks
import { useIsMobileWithHydration } from "@/hooks/use-mobile";
import { useListenToRankChanges } from "@/hooks/useListenToRankChanges";
import { useCompetencyAlerts } from "@/hooks/useCompetencyAlerts";
import { useSEO } from "@/hooks/useSEO";
import { useTour } from "@/contexts/OnboardingTourContext";
import { dashboardTour } from "@/components/onboarding";

const SIDEBAR_STORAGE_KEY = "sidebar-collapsed";

/**
 * Index - Main Dashboard Page
 * 
 * Architecture Notes:
 * - Auth redirect is handled by ProtectedRoute wrapper in App.tsx
 * - Layout is split into semantic sub-components for maintainability
 * - Below-the-fold widgets use LazyWidget with Intersection Observer
 * - Side-effect hooks are explicitly named for clarity
 * - Sidebar state persists in localStorage
 */
function Index() {
  // SEO configuration
  const seoConfig = useSEO();

  // Persist sidebar state in localStorage
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  
  // Defensive defaults for useAchievements
  const { 
    achievements = [], 
    hideAchievement = () => {}, 
    levelUp = null, 
    closeLevelUp = () => {} 
  } = useAchievements() ?? {};
  
  // Use hydration-aware mobile detection to prevent layout shift
  const { isMobile, isHydrated } = useIsMobileWithHydration();

  // Side-effect listeners - explicitly named for clarity
  useListenToRankChanges();
  useCompetencyAlerts();
  
  // Register dashboard tour
  useTour(dashboardTour);

  // Persist sidebar state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarCollapsed));
    } catch {
      // Ignore localStorage errors (e.g., private browsing)
    }
  }, [sidebarCollapsed]);

  // Close mobile drawer when switching to desktop viewport
  useEffect(() => {
    if (!isMobile && mobileDrawerOpen) {
      setMobileDrawerOpen(false);
    }
  }, [isMobile, mobileDrawerOpen]);

  // Memoized handlers
   const handleCloseMobileDrawer = useCallback(() => setMobileDrawerOpen(false), []);
   const handleToggleSidebar = useCallback(() => {
     setSidebarCollapsed(prev => !prev);
   }, []);
   
   const handleMenuClick = useCallback(() => {
     if (isMobile) {
       setMobileDrawerOpen(true);
     } else {
       handleToggleSidebar();
     }
   }, [isMobile, handleToggleSidebar]);

   return (
      <PageShell
        title="Dashboard"
        hideBackButton
        hideBreadcrumbs
        hideHeader
        className="flex bg-background min-h-[100dvh] relative overflow-hidden"
      >
        <h1 className="sr-only">Dashboard</h1>
        {/* Premium Ambient Background */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
          {/* Eram dois elementos de 40-50% da viewport com blur de 120-150px
              animados para sempre (x/y/scale). Blur desse tamanho é rasterizado
              a cada frame: a GPU ficava ocupada enquanto o dashboard estivesse
              aberto, em disputa com as outras animações da tela. O gradiente
              radial sozinho dá o mesmo resultado visual sem filtro e sem
              animação infinita. */}
          <div
            className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] rounded-full opacity-20"
            style={{ background: "radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)" }}
          />
          <div
            className="absolute bottom-[10%] -right-[10%] w-[50%] h-[50%] rounded-full opacity-10"
            style={{ background: "radial-gradient(circle, hsl(var(--accent)) 0%, transparent 70%)" }}
          />
          <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))] opacity-[0.03]" />
        </div>

       <SEOHead 
         title={seoConfig.title}
         description={seoConfig.description}
         keywords={seoConfig.keywords}
       />
       
       {/* Achievement System */}
       <AchievementContainer
         achievements={achievements}
         onHide={hideAchievement}
         levelUp={levelUp}
         onCloseLevelUp={closeLevelUp}
       />
 
       {/* Mobile Drawer */}
       <MobileDrawer open={mobileDrawerOpen} onClose={handleCloseMobileDrawer} />
 
       {/* Desktop Sidebar - Skeleton placeholder prevents layout shift during hydration */}
       {!isMobile && (
         isHydrated ? (
           <AppSidebar 
             collapsed={sidebarCollapsed} 
             onToggle={handleToggleSidebar} 
           />
         ) : (
           <div 
             className="hidden lg:block w-64 shrink-0 bg-card border-r border-border" 
             aria-hidden="true" 
           />
         )
       )}
 
        {/* Main Content Container */}
        {/* No desktop o Dashboard rola aqui dentro, nao na janela:
            data-scroll-container liga a restauracao do Voltar neste div.
            No mobile o wrapper externo ja rola a pagina inteira. */}
        <div
          data-scroll-container={isMobile ? undefined : ""}
          // O espaco da barra inferior vem do CSS (pb-24 md:pb-0) e nao depende
          // do JS: antes o padding so entrava depois do primeiro render e o
          // conteudo inteiro pulava (etapa 55). A area segura do aparelho entra
          // como padding extra: 6rem (a altura real da barra, h-24) + a area
          // segura. Tudo em CSS, entao ja vale no primeiro paint do celular.
          className="flex-1 overflow-auto relative z-10 [padding-bottom:calc(6rem+env(safe-area-inset-bottom,0px))] md:[padding-bottom:0px]"
        >
         {/* Top Header */}
         <DashboardHeader
           onMenuClick={handleMenuClick}
           menuExpanded={isMobile ? undefined : !sidebarCollapsed}
         />
 
         {/* O landmark principal vem do PageShell; aqui e so uma regiao nomeada. */}
         <div role="region" aria-label="Dashboard principal">
         {/* Dashboard Content */}
         <div className="p-6 md:p-10 space-y-8 md:space-y-12 max-w-[1920px] mx-auto">
           <p className="sr-only">Painel do colaborador</p>
           {/* Seasonal Event Banner */}
           <SeasonalEventBanner />
           
           {/* Onboarding Widget */}
           <OnboardingWidget />
 
           {/* Stats Grid */}
           <SectionWrapper sectionName="Estatísticas">
             <section aria-labelledby="stats-heading">
               <h2 id="stats-heading" className="sr-only">Estatísticas do usuário</h2>
               <StatsGrid />
             </section>
           </SectionWrapper>
 
           {/* Quick Actions */}
           <SectionWrapper sectionName="Ações rápidas">
             <section className="flex flex-wrap items-center gap-2 md:gap-4" aria-label="Ações rápidas">
               <QuickActions />
             </section>
           </SectionWrapper>
 
            {/* Main Grid - Split into semantic columns with improved responsiveness */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 md:gap-8 items-start">
              {/* Left Column - Missions, Quests, Team & Recognition (Takes 2 cols on XL if needed or just flows) */}
              <div className="xl:col-span-2 space-y-8 md:space-y-12">
                <SectionWrapper sectionName="Coluna Principal">
                  <DashboardLeftColumn />
                </SectionWrapper>
              </div>

              {/* Right Column - Combo, Attendance, Rankings, Leaderboard, Analytics & Rewards */}
              <div className="space-y-8 md:space-y-12">
                <SectionWrapper sectionName="Coluna Lateral">
                  <DashboardRightColumn />
                </SectionWrapper>
              </div>
            </div>
         </div>
 
         {/* Footer */}
         <DashboardFooter />
         </div>
       </div>
 
       {/* A barra inferior vem de MobileGlobalComponents (src/App.tsx:201),
           montada uma única vez para todo o app. */}
     </PageShell>
   );
}

export default Index;
