import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("Lista de notificações com hierarquia e ação destrutiva fora da frente (E107)", () => {
  const centro = ler("src/components/NotificationCenter.tsx");
  const pagina = ler("src/pages/Notifications.tsx");

  it("o título do aviso tem 14 px e peso, não mais caixa alta de 12 px", () => {
    expect(centro).not.toContain("text-xs uppercase tracking-tight truncate");
    expect(centro).toContain("text-corpo truncate leading-snug");
    expect(centro).toContain("font-semibold text-foreground");
    expect(centro).toContain("font-medium text-foreground");
  });

  it("a mensagem não é mais 12 px fora de escala", () => {
    expect(centro).toContain('text-corpo line-clamp-2 mt-1 leading-relaxed text-muted-foreground');
    expect(centro).not.toContain('"text-xs line-clamp-2 mt-1 font-medium leading-relaxed"');
  });

  it("a data perdeu o caixa alta espaçado", () => {
    expect(centro).not.toContain("text-caption font-semibold uppercase tracking-wider text-muted-foreground");
    expect(centro).toContain('"text-caption text-muted-foreground"');
  });

  it("a página usa a largura de leitura do container único", () => {
    expect(pagina).not.toContain("w-full max-w-2xl");
    expect(pagina).toContain('<PageContainer largura="leitura"');
  });

  it("Limpar todas não é mais a primeira ação em vermelho", () => {
    expect(pagina).toContain('variant="ghost" size="sm" className="gap-2 text-muted-foreground"');
    expect(pagina).not.toContain("gap-2 text-destructive");
    expect(pagina.indexOf("<ListaDeNotificacoes")).toBeLessThan(pagina.indexOf("Limpar todas"));
  });
});