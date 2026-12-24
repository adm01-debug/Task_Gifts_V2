import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("Lista de recompensas da loja administrativa (E110)", () => {
  const rewards = ler("src/components/shop-admin/RewardsManager.tsx");
  const pagina = ler("src/pages/ShopAdmin.tsx");

  it("as raridades usam as cores do tema, sem paleta crua", () => {
    expect(rewards).not.toContain("getRarityConfig");
    expect(rewards).not.toMatch(/purple-\d|blue-\d/);
    expect(rewards).toContain("const RARITY_CONFIG: Record<");
    expect(rewards).toContain('{ label: "Comum", badge: "neutral", border: "border-l-muted-foreground", fundo: "bg-muted" }');
    expect(rewards).toContain('{ label: "Raro", badge: "info", border: "border-l-secondary", fundo: "bg-secondary/10" }');
    expect(rewards).toContain('{ label: "Épico", badge: "outline", border: "border-l-accent", fundo: "bg-accent/10" }');
    expect(rewards).toContain('{ label: "Lendário", badge: "warning", border: "border-l-warning", fundo: "bg-warning/10" }');
  });

  it("o texto da raridade não carrega cor própria", () => {
    expect(rewards).not.toContain("rarityConfig.textColor");
    expect(rewards).toContain("<Badge variant={rarityConfig.badge}>");
  });

  it("o preço sai com separador de milhar", () => {
    expect(rewards).not.toContain("🪙 {reward.price_coins}");
    expect(rewards).toContain('{reward.price_coins.toLocaleString("pt-BR")} moedas');
  });

  it("estoque sem limite é dito em português", () => {
    expect(rewards).not.toContain("∞ estoque");
    expect(rewards).toContain('"Estoque ilimitado"');
  });

  it("lista vazia ensina o próximo passo e o carregamento tem esqueleto", () => {
    expect(rewards).not.toContain("Carregando recompensas");
    expect(rewards).toContain('title="Nenhuma recompensa cadastrada"');
    expect(rewards).toContain('action={{ label: "Nova recompensa", onClick: handleCreate }}');
    expect(rewards).toContain('<Skeleton key={i} className="h-16 w-full" />');
  });

  it("a página usa o container único de largura", () => {
    expect(pagina).not.toContain("max-w-7xl mx-auto space-y-6 p-4 md:p-6 lg:p-8 pb-24");
    expect(pagina).toContain("<PageContainer className=");
    expect(pagina).toContain("</PageContainer>");
  });
});