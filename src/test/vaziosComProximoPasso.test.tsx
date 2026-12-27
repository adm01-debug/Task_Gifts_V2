import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DepartmentMembersList } from "@/components/admin/departments/DepartmentMembersList";

/** PLANO-200 item 83: tela vazia usa EmptyState e diz o próximo passo. */
describe("vazios com próximo passo", () => {
  it("departamento sem membros explica e deixa adicionar", async () => {
    const adicionar = vi.fn();
    render(
      <DepartmentMembersList
        members={[]}
        onAddMember={adicionar}
        onRemoveMember={vi.fn()}
        onToggleManager={vi.fn()}
        removingMemberIds={new Set()}
        togglingManagerIds={new Set()}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Adicione o primeiro colaborador");
    await userEvent.click(screen.getByRole("button", { name: "Adicionar membro" }));
    expect(adicionar).toHaveBeenCalledOnce();
  });

  it("vazio escrito à mão só onde o texto já basta ou não é uma lista", () => {
    const conferidos = new Set([
      // o próprio texto (ou um botão ao lado) já diz o próximo passo
      "ActivityComments", "CertificationsPanel", "DailyQuests", "GoalsWidget", "LeagueCard",
      "MyDevelopmentPlanWidget", "MyNineBoxWidget", "SocialFeed", "TrailRecommendations",
      "AnnouncementPublisher", "CelebrationManager", "FeedbackCycleManager", "OrganizationSettings",
      "SurveyCreator", "AssignmentsTab", "SatisfacaoPorRotaCard", "TelemetriaDeNavegacao", "AuctionAuditTrail",
      "BossConsolidatedReportCard", "PackList", "TradeInbox", "ClimateSurveyResults", "ContinuousSurveyWidget",
      "FeedbackRequestForm", "SavedFiltersBar", "LuckyWheelAuditTrail", "LuckyWheelHistory", "HighPotentialsPanel",
      "MemoryLeaderboard", "OracleLeaderboard", "ProfileActivityTimeline", "PushDeviceList", "PushSyncHistory",
      "QuestStepEditor", "AIQuestionGenerator", "SearchResultsList", "PasskeysPanel", "PushOutboxHealthTrend",
      "PurchaseGovernanceDialog", "Attendance", "AuctionsPage", "BossBattlePage", "CampaignTeamsDashboard",
      "ClimateSurveyAdmin", "ClimateSurveys", "DailyWagerPage", "DepartmentWarPage", "Duels",
      "Goals", "LightningQuizPage", "OpinionChannel", "Pdi",
      "PredictionMarketsPage", "Runbook", "SalesCampaigns", "ScratchCardPage", "SecurityDigests",
      "SequenceGamePage", "TournamentsPage",
      // notícia boa: não há o que fazer
      "ChurnPredictionPanel", "AdminAlertsPanel", "BossExecutiveSummaryCard", "CampaignImportErrorsDialog",
      "EngagementCharts", "AutoInsights", "AlertHeatmap", "ManagerConsolidatedDashboard", "WagerIntegrityCard",
      "AdminSaudeNavegacao", "WebhooksExecutive",
      // dica de campo, menu, selo ou estado de um item (não é lista vazia)
      "DemographicAttributesManager", "MensagensColaboradores", "UserRow", "BoardTileRow",
      "EmitirCertificacaoDialog", "OpinionTreatmentDialog", "TourLauncher", "QuestionStatsInline",
      "SecurityOverviewTab", "ErrorBudget", "ReliabilitySLO",
      // valor de campo, rótulo ou contador dentro de {ternário}, não é lista vazia
      "Leagues", "QuestBuilder", "GoalBetSearchInput",
      // o botão ao lado ou o próprio texto do ternário já diz o próximo passo
      "CompetenciasAdmin", "MissoesDepartamentoAdmin", "CampaignTeamsPanel",
      // PENDENTES do item 83 (ainda sem próximo passo): arquivos em PRs abertas
      "IpWhitelistManager", "TrailModuleEditor", "ProfileKudosSection", "ExecutiveMonthlyReport",
      "IncidentMetrics", "MemoryGamePage", "Mentoria", "Postmortems", "WebhookSubscriptionDetail",
    ]);
    const arquivos = (dir: string): string[] =>
      readdirSync(path.join(process.cwd(), dir), { withFileTypes: true }).flatMap((e) => {
        const rel = `${dir}/${e.name}`;
        return e.isDirectory() ? arquivos(rel) : rel.endsWith(".tsx") ? [rel] : [];
      });
    const inicio = "(Nenhum|Nenhuma|Ainda não há|Você ainda não|Sem (registros|dados|respostas|divisão|alertas|incidentes))\\b";
    // Texto logo após a tag, ou string escolhida por ternário/&&/?? dentro de {chaves}.
    const textoSolto = new RegExp(`>\\s*(\\{[^<>;]*?[?:&|]\\s*["'\`])?${inicio}`);
    const artesanais = [...arquivos("src/pages"), ...arquivos("src/components")]
      .filter((rel) => !rel.startsWith("src/components/ui/") && !conferidos.has(path.basename(rel, ".tsx")))
      .filter((rel) => textoSolto.test(readFileSync(path.join(process.cwd(), rel), "utf8")));
    expect(artesanais).toEqual([]);
  });
});
