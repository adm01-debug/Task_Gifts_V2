import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

/** E115 — Perguntas do dia sem coluna vazia, sem lista sem fim e sem mês capitalizado. */
describe("E115 — Perguntas do dia", () => {
  const pagina = ler("src/pages/WagerQuestionAdminPage.tsx");
  const integridade = ler("src/components/wager/WagerIntegrityCard.tsx");
  const exposicao = ler("src/components/wager/WagerMonthlyExposureCard.tsx");

  it("a página usa o contêiner de largura cheia", () => {
    expect(pagina).toContain('from "@/components/navigation/PageContainer"');
    expect(pagina).toContain('<PageContainer className="px-4 md:px-6 xl:px-8">');
    expect(pagina).toContain("</PageContainer>");
  });

  it("a grade de duas colunas alinha pelo topo", () => {
    expect(pagina).toContain("grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]");
    expect(pagina).not.toContain('className="grid gap-6 lg:grid-cols-');
  });

  it("o campo de alternativa tem rótulo acessível", () => {
    expect(pagina).toMatch(/aria-label=\{`Texto da alternativa \$\{option\.id\}`\}/);
  });

  it("a lista de suspeitas rola dentro do próprio painel", () => {
    expect(integridade).toContain("max-h-[32rem] space-y-2 overflow-y-auto");
    expect(integridade).toContain('aria-label="Suspeitas do período"');
    expect(integridade).not.toContain('<ul className="space-y-2">');
  });

  it("a observação salva é texto normal, não vermelho", () => {
    expect(integridade).toContain("bg-background/70 text-xs text-foreground");
  });

  it("o mês sai como Dez. de 2026, sem capitalize", () => {
    expect(exposicao).not.toContain("capitalize\"");
    expect(exposicao).toMatch(/inline-block first-letter:uppercase/);
  });

  it("o aviso de estouro fica inteiro dentro de um único destaque", () => {
    const trecho = exposicao.slice(exposicao.indexOf("pode estourar o orçamento"));
    expect(trecho.slice(0, 400)).toContain("</span>");
    expect(exposicao).toContain('<span className="text-foreground">');
  });
});