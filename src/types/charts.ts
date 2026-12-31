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
// Achievement Types
export interface AchievementRecord {
  icon: string;
  name: string;
  rarity: string;
  xp_reward: number;
}

// Profile Types for DepartmentsManager
