import { supabase } from "@/integrations/supabase/client";
import { diaLocal } from "@/lib/diaLocal";
import type { Database } from "@/integrations/supabase/types";
import { usuarioDaSessao } from "@/lib/authSessao";

export interface Celebration {
  id: string;
  user_id: string;
  celebration_type: 'birthday' | 'work_anniversary' | 'milestone' | 'custom';
  title: string;
  description: string | null;
  celebration_date: string;
  year_count: number | null;
  is_public: boolean;
  auto_generated: boolean;
  xp_reward: number;
  coin_reward: number;
  reward_granted_at: string | null;
  created_at: string;
  profile?: {
    display_name: string | null;
    avatar_url: string | null;
  };
}

export interface CelebrationRewardResult {
  status: "creditado" | "ja_creditado" | "sem_premio" | "fora_do_dia" | "nao_e_sua" | "nao_encontrada" | "desconhecido";
  xp: number;
  coins: number;
}

const STATUS_DE_RESGATE: CelebrationRewardResult["status"][] = [
  "creditado",
  "ja_creditado",
  "sem_premio",
  "fora_do_dia",
  "nao_e_sua",
  "nao_encontrada",
  "desconhecido",
];

export interface CelebrationInsert {
  celebration_type: Celebration['celebration_type'];
  title: string;
  description?: string;
  celebration_date: string;
  is_public?: boolean;
  xp_reward?: number;
  coin_reward?: number;
}

export const celebrationsService = {
  async getTodayCelebrations(): Promise<Celebration[]> {
    const today = diaLocal();
    
    const { data, error } = await supabase
      .from("celebrations")
      .select(`
        *,
        profile:profiles(display_name, avatar_url)
      `)
      .eq("celebration_date", today)
      .eq("is_public", true)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data ?? []) as unknown as Celebration[];
  },

  async getUpcomingCelebrations(days = 7): Promise<Celebration[]> {
    const today = new Date();
    const endDate = new Date(today);
    endDate.setDate(endDate.getDate() + days);
    
    const { data, error } = await supabase
      .from("celebrations")
      .select(`
        *,
        profile:profiles(display_name, avatar_url)
      `)
      .gte("celebration_date", diaLocal(today))
      .lte("celebration_date", diaLocal(endDate))
      .eq("is_public", true)
      .order("celebration_date", { ascending: true });

    if (error) throw error;
    return (data ?? []) as unknown as Celebration[];
  },

  async getMyCelebrations(): Promise<Celebration[]> {
    const user = await usuarioDaSessao();
    if (!user) throw new Error("Sessão expirada. Entre novamente para continuar.");

    const { data, error } = await supabase
      .from("celebrations")
      .select("*")
      .eq("user_id", user.id)
      .order("celebration_date", { ascending: false });

    if (error) throw error;
    return (data ?? []) as Celebration[];
  },

  async createCelebration(celebration: CelebrationInsert): Promise<Celebration> {
    const user = await usuarioDaSessao();
    if (!user) throw new Error("Sessão expirada. Entre novamente para continuar.");

    const { data, error } = await supabase
      .from("celebrations")
      .insert({
        ...celebration,
        user_id: user.id,
      })
      .select()
      .single();

    if (error) throw error;
    return data as Celebration;
  },

  async updateProfileDates(birthDate?: string, hireDate?: string): Promise<void> {
    const user = await usuarioDaSessao();
    if (!user) throw new Error("Sessão expirada. Entre novamente para continuar.");

    const updates: Pick<Database["public"]["Tables"]["profiles"]["Update"], "birth_date" | "hire_date"> = {};
    if (birthDate) updates.birth_date = birthDate;
    if (hireDate) updates.hire_date = hireDate;

    if (Object.keys(updates).length > 0) {
      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", user.id);

      if (error) throw error;
    }
  },

  async generateAnnualCelebrations(userId: string): Promise<void> {
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, birth_date, hire_date")
      .eq("id", userId)
      .maybeSingle();

    if (!profile) return;

    const currentYear = new Date().getFullYear();
    const celebrations: Omit<Celebration, 'id' | 'created_at' | 'profile' | 'reward_granted_at'>[] = [];

    // `new Date("1990-05-10")` é meia-noite UTC; `toISOString()` devolveria o
    // dia anterior no fuso de Brasília. `diaLocal` formata o calendário local.
    const aniversarioNoAno = (iso: string) => {
      const [, mes, dia] = iso.slice(0, 10).split("-");
      return diaLocal(new Date(currentYear, Number(mes) - 1, Number(dia), 12));
    };

    // Birthday
    if (profile.birth_date) {
      const birthDate = new Date(profile.birth_date);
      
      celebrations.push({
        user_id: userId,
        celebration_type: 'birthday',
        title: `🎂 Aniversário de ${profile.display_name}`,
        description: `Hoje é o aniversário de ${profile.display_name}! Deseje os parabéns!`,
        celebration_date: aniversarioNoAno(profile.birth_date),
        year_count: currentYear - birthDate.getFullYear(),
        is_public: true,
        auto_generated: true,
        xp_reward: 50,
        coin_reward: 25,
      });
    }

    // Work anniversary
    if (profile.hire_date) {
      const hireDate = new Date(profile.hire_date);
      const yearsAtCompany = currentYear - hireDate.getFullYear();
      
      if (yearsAtCompany > 0) {
        celebrations.push({
          user_id: userId,
          celebration_type: 'work_anniversary',
          title: `🎊 ${yearsAtCompany} ${yearsAtCompany === 1 ? 'ano' : 'anos'} de ${profile.display_name}`,
          description: `${profile.display_name} completa ${yearsAtCompany} ${yearsAtCompany === 1 ? 'ano' : 'anos'} na empresa! Parabéns pela jornada!`,
          celebration_date: aniversarioNoAno(profile.hire_date),
          year_count: yearsAtCompany,
          is_public: true,
          auto_generated: true,
          xp_reward: 100 * yearsAtCompany,
          coin_reward: 50 * yearsAtCompany,
        });
      }
    }

    // Insert celebrations (upsert to avoid duplicates)
    for (const celebration of celebrations) {
      const { error } = await supabase
        .from("celebrations")
        .upsert(celebration, { 
          onConflict: 'user_id,celebration_type,celebration_date',
          ignoreDuplicates: true 
        });

      // Sem o indice unico da tripla o Postgres recusa o ON CONFLICT e, como o
      // retorno era descartado, a celebracao do ano nunca era gravada em silencio.
      if (error) throw error;
    }
  },

  // O premio do banner ("+50 XP . +25 Coins") era apenas decorativo: o valor
  // creditado e recalculado pelo servidor em claim_celebration_reward.
  async claimCelebrationReward(celebrationId: string): Promise<CelebrationRewardResult> {
    const { data, error } = await supabase.rpc("claim_celebration_reward", {
      p_celebration_id: celebrationId,
    });

    if (error) throw error;

    const bruto = (data ?? {}) as Record<string, unknown>;
    const status = String(bruto.status ?? "");
    return {
      status: STATUS_DE_RESGATE.includes(status as CelebrationRewardResult["status"])
        ? (status as CelebrationRewardResult["status"])
        : "desconhecido",
      xp: Number(bruto.xp ?? 0),
      coins: Number(bruto.coins ?? 0),
    };
  },

  getCelebrationIcon(type: Celebration['celebration_type']): string {
    const icons: Record<Celebration['celebration_type'], string> = {
      birthday: '🎂',
      work_anniversary: '🎊',
      milestone: '🏆',
      custom: '🎉',
    };
    return icons[type] || '🎉';
  },
};
