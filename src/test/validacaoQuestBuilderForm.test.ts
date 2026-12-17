import { describe, it, expect } from "vitest";
import { questFormSchema } from "@/lib/validations";

// Anexo A21: a tela de criar/editar quest passa a usar este schema como
// validação de salvar. Estes casos cobrem os limites que a checagem anterior
// (só "não vazio") não pegava.
const base = {
  title: "Onboarding de novatos",
  description: "Trilha guiada para quem entrou este mês",
  icon: "📚",
  difficulty: "medium" as const,
  xpReward: 100,
  coinReward: 50,
  deadlineDays: 30,
  maxParticipants: 20,
  tags: ["onboarding"],
  steps: [],
};

describe("questFormSchema no salvamento da quest", () => {
  it("aceita o formulário completo", () => {
    expect(questFormSchema.safeParse(base).success).toBe(true);
  });

  it("recusa descrição curta com mensagem legível", () => {
    const r = questFormSchema.safeParse({ ...base, description: "curta" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/pelo menos 10/);
  });

  it("recusa XP acima do teto em vez de salvar valor absurdo", () => {
    expect(questFormSchema.safeParse({ ...base, xpReward: 50001 }).success).toBe(false);
  });

  it("aceita prazo e participantes nulos (opcionais desligados)", () => {
    expect(
      questFormSchema.safeParse({ ...base, deadlineDays: null, maxParticipants: null }).success,
    ).toBe(true);
  });

  it("recusa mais de 10 tags", () => {
    expect(
      questFormSchema.safeParse({ ...base, tags: Array.from({ length: 11 }, (_, i) => `t${i}`) }).success,
    ).toBe(false);
  });
});
