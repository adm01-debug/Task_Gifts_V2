import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ler = (caminho: string) => readFileSync(resolve(__dirname, "..", caminho), "utf-8");

/**
 * Etapa 100 — botões de humor e de selo de kudos.
 * Um emoji sozinho não tem nome lido por leitor de tela, e a seleção era
 * comunicada só por cor/variant.
 */
describe("etapa 100 — humor do check-in e selo de kudos", () => {
  it("o grupo de humor é um radiogroup com nome e estado por item", () => {
    const fonte = ler("pages/Checkins.tsx");
    expect(fonte).toMatch(/role="radiogroup"/);
    expect(fonte).toMatch(/aria-labelledby="mood-label"/);
    expect(fonte).toMatch(/aria-checked=\{moodRating === i \+ 1\}/);
    expect(fonte).toMatch(/aria-label=\{`\$\{i \+ 1\} de 5: \$\{nomesDeHumor\[i\]\}`\}/);
    expect(fonte).toContain("nomesDeHumor");
  });

  it("o selo de kudos selecionado expõe aria-pressed", () => {
    const fonte = ler("components/PeerRecognition.tsx");
    expect(fonte).toMatch(/aria-pressed=\{selectedBadge\?\.id === badge\.id\}/);
  });
});

/**
 * Etapa 138 — TabsList com grid-cols fixo de 4 a 7 estourava em 360px.
 * O padrão é: flex com scroll horizontal no celular, grid a partir de md.
 */
const tabs = [
  "pages/SecurityDashboard.tsx",
  "components/rbac/RBACDashboard.tsx",
  "components/AvatarCustomizer.tsx",
  "pages/BIDashboard.tsx",
  "pages/ExecutiveDashboard.tsx",
] as const;

describe("etapa 138 — abas navegáveis no celular", () => {
  it.each(tabs)("%s rola horizontalmente no celular", (arquivo) => {
    const fonte = ler(arquivo);
    const lista = fonte.match(/<TabsList className="[^"]*"/g) ?? [];
    expect(lista.length).toBeGreaterThan(0);
    for (const tag of lista) {
      expect(tag).toContain("overflow-x-auto");
    }
  });
});
