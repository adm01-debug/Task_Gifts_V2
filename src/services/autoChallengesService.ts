 import { supabase } from "@/integrations/supabase/client";
 import { logger } from "./loggingService";

export interface AutoChallenge {
  id: string;
  type: "feedback" | "learning" | "checkin" | "kudos" | "goal" | "streak" | "pdi";
  title: string;
  description: string;
  icon: string;
  target: number;
  current: number;
  xp_reward: number;
  coin_reward: number;
  expires_at: string;
  difficulty: "easy" | "medium" | "hard";
  is_active: boolean;
}

// Challenge templates that rotate weekly
const CHALLENGE_TEMPLATES: Omit<AutoChallenge, "id" | "current" | "expires_at" | "is_active">[] = [
  // Feedback challenges
  {
    type: "feedback",
    title: "Semana do feedback",
    description: "Envie 3 feedbacks construtivos para colegas",
    icon: "💬",
    target: 3,
    xp_reward: 50,
    coin_reward: 25,
    difficulty: "easy",
  },
  {
    type: "feedback",
    title: "Mestre do feedback",
    description: "Envie 5 feedbacks para diferentes pessoas",
    icon: "🎯",
    target: 5,
    xp_reward: 100,
    coin_reward: 50,
    difficulty: "medium",
  },
  
  // Learning challenges
  {
    type: "learning",
    title: "Aprendiz dedicado",
    description: "Complete 2 módulos de trilhas de aprendizado",
    icon: "📚",
    target: 2,
    xp_reward: 75,
    coin_reward: 30,
    difficulty: "easy",
  },
  {
    type: "learning",
    title: "Maratona do conhecimento",
    description: "Complete 5 módulos de trilhas",
    icon: "🧠",
    target: 5,
    xp_reward: 150,
    coin_reward: 75,
    difficulty: "hard",
  },
  
  // Check-in challenges
  {
    type: "checkin",
    title: "Presente & pontual",
    description: "Faça check-in pontual 5 dias seguidos",
    icon: "⏰",
    target: 5,
    xp_reward: 80,
    coin_reward: 40,
    difficulty: "medium",
  },
  
  // Kudos challenges
  {
    type: "kudos",
    title: "Reconhecedor",
    description: "Dê 3 kudos para colegas",
    icon: "⭐",
    target: 3,
    xp_reward: 45,
    coin_reward: 20,
    difficulty: "easy",
  },
  {
    type: "kudos",
    title: "Embaixador da gratidão",
    description: "Dê 7 kudos durante a semana",
    icon: "🌟",
    target: 7,
    xp_reward: 120,
    coin_reward: 60,
    difficulty: "hard",
  },
  
  // Goal challenges
  {
    type: "goal",
    title: "Foco nos resultados",
    description: "Atualize o progresso de 2 OKRs",
    icon: "🎯",
    target: 2,
    xp_reward: 60,
    coin_reward: 30,
    difficulty: "easy",
  },
  
  // Streak challenges
  {
    type: "streak",
    title: "Fogo ardente",
    description: "Mantenha um streak de 7 dias",
    icon: "🔥",
    target: 7,
    xp_reward: 100,
    coin_reward: 50,
    difficulty: "medium",
  },
  
  // PDI challenges
  {
    type: "pdi",
    title: "Desenvolvedor pessoal",
    description: "Complete 1 ação do seu PDI",
    icon: "📈",
    target: 1,
    xp_reward: 70,
    coin_reward: 35,
    difficulty: "medium",
  },
];

// Service for auto-generated challenges
export const autoChallengesService = {
  // Generate weekly challenges for a user
  async generateWeeklyChallenges(userId: string): Promise<AutoChallenge[]> {
    const weekEnd = new Date();
    weekEnd.setDate(weekEnd.getDate() + (7 - weekEnd.getDay())); // End of week
    weekEnd.setHours(23, 59, 59, 999);

    // Select 3-4 random challenges based on user activity
    const selectedTemplates = this.selectChallengesForUser(CHALLENGE_TEMPLATES);

    return selectedTemplates.map((template, index) => ({
      ...template,
      id: `challenge-${userId}-${Date.now()}-${index}`,
      current: 0,
      expires_at: weekEnd.toISOString(),
      is_active: true,
    }));
  },

  // Select challenges based on user patterns (mix of difficulties)
  selectChallengesForUser(
    templates: typeof CHALLENGE_TEMPLATES
  ): typeof CHALLENGE_TEMPLATES {
    // Ensure variety - 1 easy, 1 medium, 1 hard (or medium if no hard available)
    const easy = templates.filter((t) => t.difficulty === "easy");
    const medium = templates.filter((t) => t.difficulty === "medium");
    const hard = templates.filter((t) => t.difficulty === "hard");

    const selected: typeof CHALLENGE_TEMPLATES = [];

    // Pick 1 easy
    if (easy.length > 0) {
      selected.push(easy[Math.floor(Math.random() * easy.length)]);
    }

    // Pick 1-2 medium
    if (medium.length > 0) {
      selected.push(medium[Math.floor(Math.random() * medium.length)]);
    }

    // Pick 1 hard
    if (hard.length > 0) {
      selected.push(hard[Math.floor(Math.random() * hard.length)]);
    }

    return selected;
  },

   // Get user's current challenges from DB
   async getCurrentChallenges(userId: string): Promise<AutoChallenge[]> {
     const { data, error } = await supabase
       .from("user_challenges")
       .select("*")
       .eq("user_id", userId)
       .eq("is_active", true)
       .gte("expires_at", new Date().toISOString()); 
     if (error) {
       logger.apiError("Error fetching challenges", error, "autoChallengesService");
       return [];
     }
 
     if (data && data.length > 0) {
       return (data ?? []) as AutoChallenge[];
     }
 
     // Generate new challenges if none found or expired. O sorteio, a meta e o
     // premio vem do catalogo `challenge_templates` no banco; `user_challenges`
     // e somente leitura para o cliente (20261245010000).
     const { data: viaRpc, error: erroRpc } = await supabase.rpc("refresh_weekly_challenges");
 
     if (!erroRpc) {
       const resultado = viaRpc as { success: boolean; reason?: string; challenges?: AutoChallenge[] } | null;
       if (resultado?.success && resultado.challenges) return resultado.challenges;
       // `already_active` e `already_drawn_this_week` significam que o sorteio NAO
       // criou nada porque ja existia desafio vivo - inclusive os que um gatilho
       // acabou de criar entre a leitura acima e a RPC. Devolver lista vazia aqui
       // escondia desafios vivos numa corrida; reler o banco e' a resposta certa
       // nos dois casos.
       if (resultado?.success) {
         const { data: vivos } = await supabase
           .from("user_challenges")
           .select("*")
           .eq("user_id", userId)
           .eq("is_active", true)
           .gte("expires_at", new Date().toISOString());

         if (vivos && vivos.length > 0) return vivos as AutoChallenge[];
       }
     } else {
       logger.apiError("Error creating new challenges", erroRpc, "autoChallengesService");
     }
 
     // Fallback so para banco sem a RPC (deploy fora de ordem): gera em memória
     // para a sessão atual em vez de deixar a tela vazia.
     return this.generateWeeklyChallenges(userId);
   },
 
   // Update challenge progress
   async updateChallengeProgress(
     userId: string,
     challengeType: AutoChallenge["type"],
     increment: number = 1
   ): Promise<{ challenge: AutoChallenge | null; completed: boolean }> {
     // O banco avança um desafio por tipo, marca a conclusão e credita o prêmio
     // (economy_grants trava repetição). Nada disso pode vir do cliente.
     void userId;
     const { data, error } = await supabase.rpc("advance_challenge", {
       p_type: challengeType,
       p_increment: increment,
     });
 
     if (error) {
       logger.apiError("Error updating challenge progress", error, "autoChallengesService");
       return { challenge: null, completed: false };
     }
 
     const resultado = data as {
       success: boolean;
       reason?: string;
       challenge?: AutoChallenge | null;
       completed?: boolean;
     } | null;
 
     if (!resultado?.success) return { challenge: null, completed: false };
 
     return {
       challenge: (resultado.challenge ?? null) as AutoChallenge | null,
       completed: Boolean(resultado.completed),
     };
   },

  // Get challenge progress stats
  getChallengeStats(challenges: AutoChallenge[]): {
    total: number;
    completed: number;
    inProgress: number;
    totalXpPossible: number;
    earnedXp: number;
  } {
    const completed = challenges.filter((c) => c.current >= c.target);
    const inProgress = challenges.filter(
      (c) => c.current < c.target && c.is_active
    );

    return {
      total: challenges.length,
      completed: completed.length,
      inProgress: inProgress.length,
      totalXpPossible: challenges.reduce((acc, c) => acc + c.xp_reward, 0),
      earnedXp: completed.reduce((acc, c) => acc + c.xp_reward, 0),
    };
  },

   // Reset challenges (for testing)
   async resetChallenges(userId: string): Promise<void> {
     void userId;
     // Desativa so os desafios do proprio usuario, no banco.
     await supabase.rpc("reset_weekly_challenges");
   },
};
