import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 122 — polling redundante com realtime.
 *
 * Estes hooks assinam postgres_changes e invalidam a própria query; um
 * refetchInterval por cima só multiplica requests (N usuários × N widgets).
 * O guard existe para o polling não voltar por conveniência: se algum dia o
 * realtime destes hooks for removido, o polling precisa voltar junto.
 */
const ler = (caminho: string) => readFileSync(resolve(__dirname, "..", caminho), "utf-8");

const comRealtime = [
  "hooks/useDuels.ts",
  "hooks/useWeeklyChallenge.ts",
  "hooks/useQuizScores.ts",
] as const;

describe("etapa 122 — polling só onde não há realtime", () => {
  it.each(comRealtime)("%s assina realtime e não faz polling", (arquivo) => {
    const fonte = ler(arquivo);
    expect(fonte).toContain("postgres_changes");
    expect(fonte).not.toMatch(/refetchInterval/);
  });

  it.each(["hooks/useCombo.ts", "hooks/useAttendance.ts"] as const)(
    "%s não faz polling de dado que só muda por ação do usuário",
    (arquivo) => {
      expect(ler(arquivo)).not.toMatch(/refetchInterval/);
    },
  );

  it("a invalidação dos duelos cobre todas as listas", () => {
    expect(ler("hooks/useDuels.ts")).toContain("duelKeys.all");
  });

  it("analytics ao vivo mantém realtime e usa fallback de 5 min, não 30 s", () => {
    const fonte = ler("pages/RealTimeAnalytics.tsx");
    expect(fonte).toContain("audit-realtime");
    expect(fonte).toContain("300_000");
    expect(fonte).not.toContain("}, 30000)");
  });
});
