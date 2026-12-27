import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (nome: string) => readFileSync(resolve(__dirname, `../hooks/${nome}`), "utf-8");

describe("etapa 30 — canais realtime com filtro", () => {
  it("liga assina so' os membros da minha liga", () => {
    const s = ler("useLeagues.ts");
    expect(s).toMatch(/filter: `league_id=eq\.\$\{minhaLigaId\}`/);
    expect(s).toMatch(/league-realtime:\$\{minhaLigaId\}/);
    expect(s).toMatch(/\}, \[queryClient, minhaLigaId, meuId\]\);/);
  });

  it("placar do quiz assina so' os jogos do dia", () => {
    const s = ler("useQuizScores.ts");
    expect(s).toMatch(/filter: `played_at=eq\.\$\{date \?\? diaLocal\(\)\}`/);
    expect(s).toMatch(/import \{ diaLocal \} from "@\/lib\/diaLocal";/);
  });

  it("evento sazonal assina so' os ativos", () => {
    expect(ler("useSeasonalEvents.ts")).toMatch(/filter: "is_active=eq\.true"/);
  });

  it("duelos continuam filtrando desafiante e desafiado", () => {
    const s = ler("useDuels.ts");
    expect(s).toMatch(/challenger_id=eq\.\$\{userId\}/);
    expect(s).toMatch(/opponent_id=eq\.\$\{userId\}/);
  });
});
