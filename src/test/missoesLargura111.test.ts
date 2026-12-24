import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

describe("E111 · lista de missoes de departamento usa a largura toda", () => {
  const fonte = ler("src/pages/MissoesDepartamentoAdmin.tsx");

  it("nao mantem a grade de duas colunas que deixava metade da tela vazia", () => {
    expect(fonte).not.toMatch(/md:grid-cols-2/);
    expect(fonte).toMatch(/grid grid-cols-1 gap-2/);
  });

  it("nao usa mais o titulo em caixa alta espacada nem o peso black", () => {
    expect(fonte).not.toMatch(/tracking-widest/);
    expect(fonte).not.toMatch(/text-body font-black/);
    expect(fonte).toMatch(/text-caption font-medium text-muted-foreground/);
    expect(fonte).toMatch(/text-bloco font-semibold/);
  });

  it("o conteudo fica dentro do PageContainer, com respiro lateral de 16/24/32 px", () => {
    expect(fonte).toContain('import { PageContainer } from "@/components/navigation/PageContainer";');
    expect(fonte).toMatch(/<PageContainer className="space-y-4 px-4 md:px-6 xl:px-8">/);
    expect(fonte).toMatch(/<\/PageContainer>\s*<\/PageShell>/);
  });

  it("os tres numeros da meta saem formatados em pt-BR", () => {
    expect(fonte).toMatch(/missao\.target_value\.toLocaleString\("pt-BR"\)/);
    expect(fonte).toMatch(/missao\.xp_reward\.toLocaleString\("pt-BR"\)/);
    expect(fonte).toMatch(/missao\.coin_reward\.toLocaleString\("pt-BR"\)/);
  });

  it("o cartao usa padding vertical enxuto para caber mais missoes por tela", () => {
    expect(fonte).toMatch(/px-4 py-3 sm:flex-nowrap sm:items-center/);
    expect(fonte).not.toMatch(/flex flex-wrap items-start gap-3 p-4 sm:flex-nowrap/);
  });

  it("o botao Nova missao mantem o tamanho padrao", () => {
    expect(fonte).toMatch(/<Button onClick=\{abrirCriacao\}>/);
    expect(fonte).not.toMatch(/<Button onClick=\{abrirCriacao\} size="sm">/);
  });
});