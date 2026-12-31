/**
 * Etapas 85 e 93: texto de tela em PT-BR, sem codificação corrompida e com um
 * só nome para "missão".
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Zap } from "lucide-react";
import { GlobalSearch } from "@/components/GlobalSearch";
import { PowerUps } from "@/components/ui/power-ups";
import { TERMS } from "@/lib/copy";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ isAdmin: false, isManager: false, hasAnyRole: () => false }),
}));
vi.mock("@/hooks/useTrails", () => ({ usePublishedTrails: () => ({ data: [] }) }));
vi.mock("@/hooks/useQuests", () => ({ useQuests: () => ({ data: [] }) }));
vi.mock("@/hooks/useProfiles", () => ({ useProfiles: () => ({ data: [] }) }));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/hooks/useShop", () => ({ useShopRewards: () => ({ data: [] }) }));

const raiz = resolve(process.cwd(), "src");

function fontes(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entrada) => {
    const caminho = join(dir, entrada.name);
    if (entrada.isDirectory()) return ["test", "stories", "__tests__", "integrations"].includes(entrada.name) ? [] : fontes(caminho);
    return /\.tsx?$/.test(entrada.name) && !/\.(test|stories)\./.test(entrada.name) ? [caminho] : [];
  });
}

describe("codificação", () => {
  it("os atalhos da busca mostram emojis de verdade", async () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <GlobalSearch trigger={<button type="button">Buscar</button>} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Buscar" }));
    for (const emoji of ["🏠", "📚", "🎯", "🛍️", "🏆", "👤"]) {
      expect((await screen.findAllByText(emoji)).length).toBeGreaterThan(0);
    }
  });

  it("nenhum arquivo de src tem UTF-8 gravado duas vezes", () => {
    const corrompidos = fontes(raiz).filter((arquivo) => /ðŸ|â€|Ã[©£§µ¡³ºª]/.test(readFileSync(arquivo, "utf8")));
    expect(corrompidos).toEqual([]);
  });

  // Outro estrago de codificacao: o acento vira "?" ("leil?o", "a??es") e a tela
  // mostra a palavra quebrada. Ja aconteceu em Leiloes, Roleta e no plano de PDI.
  it("nenhum texto de src tem acento trocado por interrogação", () => {
    const palavraQuebrada = /(?<=^|[\s>"'`(])[A-Za-zÀ-ú]+\?{1,2}[a-zà-ú]+(?:\?{1,2}[a-zà-ú]+)*(?=$|[\s,.;:!<"'`)])/;
    const corrompidos = fontes(raiz).flatMap((arquivo) =>
      readFileSync(arquivo, "utf8").split("\n").filter((linha) => palavraQuebrada.test(linha)).map((linha) => `${arquivo}: ${linha.trim()}`),
    );
    expect(corrompidos).toEqual([]);
  });
});

describe("power-ups", () => {
  it("fala português no cartão e na confirmação", async () => {
    render(
      <PowerUps
        availablePowerUps={[{ id: "xp", name: "Turbo", description: "d", icon: Zap, multiplier: 2, duration: 30, color: "text-primary", gradient: "from-primary", cost: 10 }]}
        userCoins={100}
        onActivate={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /Turbo/ }));
    expect(screen.getByText("Pronto para ativar · Duração: 30 min")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ativar (10)" })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/[A-Z]{3,}_|MOD_|DEPLOY/);
  });
});

/** Textos que aparecem na tela: JSX e strings com cara de frase. */
function comQuest(arquivo: string): string[] {
  const fonte = ts.createSourceFile(arquivo, readFileSync(arquivo, "utf8"), ts.ScriptTarget.Latest, true);
  const achados: string[] = [];
  const ver = (no: ts.Node) => {
    let visivel = false;
    if (ts.isJsxText(no)) visivel = /\bquests?(?![\p{L}_])/iu.test(no.text);
    else if (ts.isStringLiteralLike(no) || ts.isTemplateHead(no) || ts.isTemplateMiddle(no) || ts.isTemplateTail(no)) {
      const texto = no.text;
      // Chave ou identificador ("quests", "quest_id") não é texto; log em inglês e nome de log também não.
      visivel =
        (/\bQuests?(?![\p{L}_])/u.test(texto) || (/\s/.test(texto.trim()) && /\bquests?(?![\p{L}_(])/iu.test(texto))) &&
        !/^(Failed|Falha ao desfazer quest)/.test(texto);
    }
    if (visivel) achados.push(`${arquivo.slice(raiz.length + 1)}:${fonte.getLineAndCharacterOfPosition(no.getStart()).line + 1}`);
    ts.forEachChild(no, ver);
  };
  ver(fonte);
  return achados;
}

describe("vocabulário", () => {
  it("o glossário é escrito como se lê na tela", () => {
    expect(TERMS.quest).toBe("missão");
    expect(TERMS.streak).toBe("sequência");
  });

  it("nenhuma tela chama missão de Quest", () => {
    const achados = fontes(raiz)
      .flatMap(comQuest)
      // O bloco em inglês das traduções continua em inglês.
      .filter((achado) => !/^i18n\/translations\.ts:(5|6|7)\d\d$/.test(achado))
      // Arquivo em uso por outra PR aberta quando a etapa foi feita.
      .filter((achado) => !achado.startsWith("services/notificationsService.ts:"));
    expect(achados).toEqual([]);
  }, 30_000);
});
