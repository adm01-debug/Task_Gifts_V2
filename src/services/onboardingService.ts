import { supabase } from "@/integrations/supabase/client";
import { logger } from "./loggingService";

export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  icon: string;
  xpReward: number;
  coinReward: number;
  action?: string;
  route?: string;
}

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: "welcome",
    title: "Bem-vindo ao Task Gifts!",
    description: "Conheça a plataforma de gamificação corporativa",
    icon: "🎉",
    xpReward: 10,
    coinReward: 5,
  },
  {
    id: "profile",
    title: "Complete seu perfil",
    description: "Adicione sua foto e informações pessoais",
    icon: "👤",
    xpReward: 25,
    coinReward: 10,
    route: "/profile",
  },
  {
    id: "explore_dashboard",
    title: "Explore o dashboard",
    description: "Conheça suas estatísticas e progresso",
    icon: "📊",
    xpReward: 15,
    coinReward: 5,
    route: "/",
  },
  {
    id: "first_checkin",
    title: "Faça seu primeiro check-in",
    description: "Registre sua presença e ganhe XP",
    icon: "⏰",
    xpReward: 30,
    coinReward: 15,
    route: "/ponto",
  },
  {
    id: "send_kudos",
    title: "Envie seu primeiro kudos",
    description: "Reconheça um colega de trabalho",
    icon: "💖",
    xpReward: 20,
    coinReward: 10,
  },
  {
    id: "start_trail",
    title: "Inicie uma trilha de aprendizado",
    description: "Comece seu desenvolvimento profissional",
    icon: "📚",
    xpReward: 25,
    coinReward: 15,
    route: "/trails",
  },
  {
    id: "visit_shop",
    title: "Visite a loja de recompensas",
    description: "Descubra como trocar suas moedas",
    icon: "🛒",
    xpReward: 15,
    coinReward: 5,
    route: "/loja",
  },
  {
    id: "set_goal",
    title: "Defina uma meta",
    description: "Crie seu primeiro objetivo ou OKR",
    icon: "🎯",
    xpReward: 25,
    coinReward: 15,
    route: "/goals",
  },
  {
    id: "join_league",
    title: "Entre em uma Liga",
    description: "Participe da competição semanal",
    icon: "🏆",
    xpReward: 30,
    coinReward: 20,
    route: "/leagues",
  },
  {
    id: "answer_survey",
    title: "Responda uma pesquisa",
    description: "Participe das pesquisas de clima",
    icon: "📋",
    xpReward: 20,
    coinReward: 10,
    route: "/surveys",
  },
  {
    id: "check_mood",
    title: "Registre seu humor",
    description: "Compartilhe como você está se sentindo",
    icon: "😊",
    xpReward: 15,
    coinReward: 10,
  },
];

export interface OnboardingProgress {
  id: string;
  user_id: string;
  current_step: number;
  completed_steps: string[];
  rewards_claimed: string[];
  started_at: string;
  completed_at: string | null;
}

export const onboardingService = {
  async getProgress(userId: string): Promise<OnboardingProgress | null> {
    const { data, error } = await supabase
      .from("onboarding_progress")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      logger.apiError('getProgress', error, 'onboardingService');
      return null;
    }

    return data as unknown as OnboardingProgress;
  },

  async initProgress(userId: string): Promise<OnboardingProgress | null> {
    // `onboarding_progress` e somente leitura para o cliente
    // (20261245010000). A RPC é idempotente: devolve o progresso existente.
    void userId;
    const { data, error } = await supabase.rpc("init_onboarding_progress");

    if (error) {
      logger.apiError('initProgress', error, 'onboardingService');
      return null;
    }

    const resultado = data as { success: boolean; progress?: unknown } | null;
    if (!resultado?.success || !resultado.progress) return null;
    return resultado.progress as unknown as OnboardingProgress;
  },

  async completeStep(userId: string, stepId: string): Promise<boolean> {
    // Passo concluído, `current_step` e `completed_at` são decididos no banco.
    void userId;
    const { data, error } = await supabase.rpc("complete_onboarding_step", { p_step_id: stepId });

    if (error) {
      logger.apiError('completeStep', error, 'onboardingService');
      return false;
    }

    const resultado = data as { success: boolean; reason?: string } | null;
    if (!resultado?.success && resultado?.reason) {
      logger.warn?.(`completeStep recusado: ${resultado.reason}`, 'onboardingService');
    }
    return Boolean(resultado?.success);
  },

  async claimReward(userId: string, stepId: string): Promise<boolean> {
    // Marca o passo como resgatado e credita XP/coins numa operação só, com o
    // valor do catálogo `onboarding_step_rewards()` no banco.
    void userId;
    const { data, error } = await supabase.rpc("claim_onboarding_step_reward", { p_step_id: stepId });

    if (error) {
      logger.apiError('claimReward', error, 'onboardingService');
      return false;
    }

    const resultado = data as { success: boolean; reason?: string } | null;
    return Boolean(resultado?.success);
  },

  async skipOnboarding(userId: string): Promise<boolean> {
    void userId;
    const { data, error } = await supabase.rpc("skip_onboarding");

    if (error) {
      logger.apiError('skipOnboarding', error, 'onboardingService');
      return false;
    }
    return Boolean((data as { success?: boolean } | null)?.success);
  },

   isOnboardingComplete(progress: OnboardingProgress | null | undefined): boolean {
    if (!progress) return false;
    return progress.completed_at !== null;
  },

   getCompletionPercentage(progress: OnboardingProgress | null | undefined): number {
    if (!progress) return 0;
    return Math.round((progress.completed_steps.length / ONBOARDING_STEPS.length) * 100);
  },
};
