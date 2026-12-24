import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

describe("E112 · mural de comunicados usa a tela toda", () => {
  const board = ler("src/components/AnnouncementsBoard.tsx");
  const pagina = ler("src/pages/Announcements.tsx");
  const home = ler("src/components/dashboard/DashboardLeftColumn.tsx");

  it("a lista da pagina nao fica presa em 400 px nem dentro de ScrollArea", () => {
    expect(board).not.toMatch(/ScrollArea/);
    expect(board).toMatch(/compacto \? "h-\[400px\] overflow-y-auto pr-4" : ""/);
  });

  it("a home mantem a altura fixa de 400 px pelo modo compacto", () => {
    expect(home).toMatch(/<AnnouncementsBoard compacto \/>/);
    expect(pagina).toMatch(/<AnnouncementsBoard \/>/);
    expect(pagina).not.toMatch(/compacto/);
  });

  it("so o modo compacto corta o texto em duas linhas", () => {
    expect(board).toMatch(/compacto \? "line-clamp-2" : ""/);
    expect(board).toMatch(/whitespace-pre-line text-sm text-muted-foreground/);
  });

  it("o selo diz Nao lido e o botao continua Novo", () => {
    expect(board).toMatch(/>Não lido<\/Badge>/);
    expect(board).not.toMatch(/>Novo<\/Badge>/);
    expect(board).toMatch(/\n\s+Novo\n\s+<\/Button>/);
  });

  it("o circulo do emoji usa o fundo neutro do tema", () => {
    expect(board).toMatch(/rounded-full bg-muted p-2 \$\{config\.color\}/);
    expect(board).not.toMatch(/text-white/);
  });

  it("a pagina usa o container de leitura no lugar da largura amarrada a mao", () => {
    expect(pagina).not.toMatch(/max-w-4xl/);
    expect(pagina).toMatch(/<PageContainer largura="leitura"/);
    // hideHeader so no celular: no computador o cabecalho do PageShell e o
    // unico titulo da tela (antes a pagina nao tinha titulo nenhum no desktop).
    expect(pagina).toMatch(/<PageShell title="Mural de anúncios" hideHeader=\{isMobile\}>/);
  });
});