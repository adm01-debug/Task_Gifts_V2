import type { TooltipContentProps } from "recharts";

// Tipos do conteúdo efetivamente entregue pelo Recharts, incluindo payload readonly.
export type RechartsTooltipPayloadItem = TooltipContentProps["payload"][number];
export type RechartsTooltipProps = Partial<Pick<TooltipContentProps, "active" | "payload" | "label">>;

// BI Dashboard Types
export interface TrendData {
  month: string;
  totalUsers: number;
  totalXp: number;
  punctualityRate: number;
  trainingRate: number;
  adoption: number;
}

export interface DepartmentData {
  name: string;
  employeeCount: number;
  totalXp: number;
  avgLevel: number;
  punctualityRate: number;
  questsCompleted: number;
  score: number;
}

export interface WeeklyEngagementData {
  day: string;
  quests: number;
}

// Shop Service Types
export interface ShopPurchaseRow {
  id: string;
  user_id: string;
  reward_id: string;
  quantity: number;
  total_coins: number;
  status: string;
  notes: string | null;
  processed_at: string | null;
  processed_by: string | null;
  created_at: string;
  reward: {
    id: string;
    name: string;
    description: string | null;
    price_coins: number;
    category: string;
    rarity: string;
    image_url: string | null;
    stock: number | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
  };
}

// Achievement Types
export interface AchievementRecord {
  icon: string;
  name: string;
  rarity: string;
  xp_reward: number;
}

// Profile Types for DepartmentsManager
export interface ProfileBasic {
  id: string;
  display_name: string | null;
  email: string | null;
  level: number;
  xp: number;
}
