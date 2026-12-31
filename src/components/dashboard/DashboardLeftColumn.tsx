import { memo } from "react";
import { SocialFeed } from "@/components/SocialFeed";
import { DepartmentMissionsLazy } from "@/components/DepartmentMissions";
import { DailyQuestsLazy } from "@/components/DailyQuests";
import { PeerRecognitionLazy } from "@/components/PeerRecognition";
import { ActiveDuelsCardLazy } from "@/components/ActiveDuelsCard";
import { TeamChallengesPanel } from "./TeamChallengesPanel";
import { GoalsWidget } from "@/components/GoalsWidget";
import { CelebrationsBanner } from "@/components/CelebrationsBanner";
import { PulseSurveyWidget } from "@/components/PulseSurveyWidget";
import { AnnouncementsBoard } from "@/components/AnnouncementsBoard";
import { AutoChallengesWidget } from "@/components/AutoChallengesWidget";
import { WeeklyGoalsWidget } from "@/components/WeeklyGoalsWidget";
import { StaggeredContainer, StaggeredItemLeft } from "@/components/StaggeredContainer";
import { LazyWidget } from "./LazyWidget";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import { LuckyDropTrigger } from "@/components/ui/lucky-drop";
import { DailyLoginBonus } from "@/components/ui/daily-login-bonus";
import { useBonusDiarioDoDashboard } from "@/hooks/useWidgetsDoDashboard";

export const DashboardLeftColumn = memo(function DashboardLeftColumn() {
  const bonusDiario = useBonusDiarioDoDashboard();

  return (
    <StaggeredContainer
      className="lg:col-span-2 space-y-6 md:space-y-8"
      staggerDelay={0.15}
      initialDelay={0.2}
      data-tour="missions"
    >
      <StaggeredItemLeft>
        <LuckyDropTrigger />
      </StaggeredItemLeft>

      <StaggeredItemLeft>
        <SectionErrorBoundary sectionName="Celebrações">
          <CelebrationsBanner />
        </SectionErrorBoundary>
      </StaggeredItemLeft>

      <StaggeredItemLeft>
        <SectionErrorBoundary sectionName="Bônus Diário">
          <DailyLoginBonus
            currentStreak={bonusDiario.currentStreak}
            rewards={bonusDiario.rewards}
            onClaimReward={bonusDiario.resgatar}
          />
        </SectionErrorBoundary>
      </StaggeredItemLeft>

      <StaggeredItemLeft>
        <SectionErrorBoundary sectionName="Desafios Semanais">
          <div data-tour="daily-challenges">
            <AutoChallengesWidget />
          </div>
        </SectionErrorBoundary>
      </StaggeredItemLeft>

      <StaggeredItemLeft>
        <div data-tour="weekly-goals">
          <WeeklyGoalsWidget />
        </div>
      </StaggeredItemLeft>

      <StaggeredItemLeft>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 [&>*]:min-w-0" data-tour="quests">
          <SectionErrorBoundary sectionName="Missões Diárias">
            <DailyQuestsLazy />
          </SectionErrorBoundary>
          <SectionErrorBoundary sectionName="Missões do Departamento">
            <DepartmentMissionsLazy />
          </SectionErrorBoundary>
        </div>
      </StaggeredItemLeft>

      <StaggeredItemLeft>
        <SectionErrorBoundary sectionName="Feed social">
          <SocialFeed limit={10} />
        </SectionErrorBoundary>
      </StaggeredItemLeft>

      <StaggeredItemLeft>
        <SectionErrorBoundary sectionName="Anúncios">
          <AnnouncementsBoard compacto />
        </SectionErrorBoundary>
      </StaggeredItemLeft>

      <StaggeredItemLeft>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 [&>*]:min-w-0 md:[&>:only-child]:col-span-2">
          <SectionErrorBoundary sectionName="Metas & OKRs">
            <GoalsWidget />
          </SectionErrorBoundary>
          <SectionErrorBoundary sectionName="Pulse Survey">
            <PulseSurveyWidget />
          </SectionErrorBoundary>
        </div>
      </StaggeredItemLeft>

      <StaggeredItemLeft>
        <SectionErrorBoundary sectionName="Desafios em Equipe">
          <TeamChallengesPanel />
        </SectionErrorBoundary>
      </StaggeredItemLeft>

      <StaggeredItemLeft>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 [&>*]:min-w-0">
          <div id="reconhecimento" tabIndex={-1} className="scroll-mt-24">
            <LazyWidget fallbackHeight="200px" variant="card">
              <SectionErrorBoundary sectionName="Reconhecimento">
                <PeerRecognitionLazy />
              </SectionErrorBoundary>
            </LazyWidget>
          </div>
          <LazyWidget fallbackHeight="200px" variant="card">
            <SectionErrorBoundary sectionName="Duelos">
              <ActiveDuelsCardLazy />
            </SectionErrorBoundary>
          </LazyWidget>
        </div>
      </StaggeredItemLeft>
    </StaggeredContainer>
  );
});
