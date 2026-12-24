import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("Feed social mostra o título e sobe a primeira publicação (E106)", () => {
  const pagina = ler("src/pages/SocialFeed.tsx");
  const barra = ler("src/components/social/FeedStatsBar.tsx");

  it("não usa mais o cabeçalho falso da PageShell", () => {
    expect(pagina).not.toContain("hideHeader");
    expect(pagina).not.toContain('<header className="px-4 py-6');
  });

  it("não cria uma faixa vazia só com o botão Atualizar", () => {
    expect(pagina).not.toContain("flex items-center justify-end");
    expect(pagina).toContain("FeedFilters");
    expect(pagina.indexOf("FeedFilters")).toBeLessThan(pagina.indexOf("<FeedStatsBar"));
  });

  it("a lista de atividades ficou sem card aninhado", () => {
    expect(pagina).not.toContain("Timeline de atividades");
    expect(pagina).not.toContain('from "@/components/ui/card"');
    expect(pagina).toContain('<section aria-label="Atividades do time">');
  });

  it("as estatísticas viram uma linha só", () => {
    expect(barra).not.toContain("grid-cols-2 md:grid-cols-5");
    expect(barra).toContain("flex flex-wrap");
    expect(barra).toContain("text-bloco tabular-nums");
  });

  it("os rótulos estão em português", () => {
    expect(barra).toContain("Ganhos de XP");
    expect(barra).toContain("Subidas de nível");
    expect(barra).toContain("Missões");
    expect(barra).not.toContain("Level ups");
    expect(barra).not.toContain("Quests");
  });
});