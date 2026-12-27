import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (caminho: string) => readFileSync(resolve(__dirname, "..", caminho), "utf8");

const proibidos = /Weekly duel|Domínio do setor|REMAINING|OPERATIVE_ID|TARGET_ID|"YOU"|"ENEMY"|Motor de duelos|>Leaderboard<|"Operative"|"You"|LVL \{|Access Full|Power XP|"On fire"|Global rank|"Recruta"|Tactical|SYSTEM:\/\/|Missões de combate|Sincronização:|Progresso de recruta|Modo elite/;

const telas = [
  "components/WeeklyChallengeCard.tsx",
  "components/LiveLeaderboard.tsx",
  "components/StatsGrid.tsx",
  "components/dashboard/DashboardHeader.tsx",
  "components/dashboard/DashboardFooter.tsx",
  "components/DepartmentMissions.tsx",
  "components/DailyQuests.tsx",
  "components/onboarding/OnboardingWidget.tsx",
];

describe("E135 — a tela inicial fala português, sem jargão de guerra", () => {
  it.each(telas)("%s não tem texto em inglês ou jargão", (arquivo) => {
    expect(ler(arquivo)).not.toMatch(proibidos);
  });

  it.each([
    ["components/WeeklyChallengeCard.tsx", "Duelo da semana"],
    ["components/WeeklyChallengeCard.tsx", "Adversário"],
    ["components/LiveLeaderboard.tsx", "Classificação"],
    ["components/LiveLeaderboard.tsx", "Ao vivo"],
    ["components/StatsGrid.tsx", '"XP"'],
    ["components/StatsGrid.tsx", '"Posição geral"'],
    ["components/DepartmentMissions.tsx", "Missões do departamento"],
    ["components/DailyQuests.tsx", "Missões do dia"],
    ["components/onboarding/OnboardingWidget.tsx", "Primeiros passos"],
  ])("%s mostra %s", (arquivo, texto) => {
    expect(ler(arquivo)).toContain(texto);
  });
});
