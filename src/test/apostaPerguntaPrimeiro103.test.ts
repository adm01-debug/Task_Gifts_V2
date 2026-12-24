import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fonte = readFileSync(resolve(process.cwd(), "src/pages/DailyWagerPage.tsx"), "utf8");

describe("E103 — a pergunta tem prioridade e o botão diz o que falta", () => {
  it("o saldo deixou de ser maior que a pergunta", () => {
    expect(fonte).not.toContain("text-3xl");
    expect(fonte).toContain('<p className="text-secao tabular-nums">{formatNumber(balance)}</p>');
    expect(fonte).toContain('className="text-xl leading-snug break-words"');
  });

  it("o multiplicador usa o separador brasileiro", () => {
    expect(fonte).not.toMatch(/multiplier\.toFixed\(2\)/);
    expect(fonte.match(/multiplier\.toLocaleString\("pt-BR"/g)).toHaveLength(2);
  });

  it("o botão desabilitado explica o motivo logo acima", () => {
    expect(fonte).toContain("motivoBloqueio");
    expect(fonte).toContain('"Escolha uma resposta para apostar"');
    expect(fonte).toContain('className="text-caption text-muted-foreground text-center"');
  });

  it("os valores de aposta saem formatados", () => {
    expect(fonte).toContain("{formatNumber(value)}");
    expect(fonte).toContain("formatNumber(entry.stakeCoins)");
    expect(fonte).toContain("formatNumber(row.stake_coins)");
    expect(fonte).toContain("formatNumber(preview.gain)");
    expect(fonte).toContain("formatNumber(preview.loss)");
    expect(fonte).toContain("formatNumber(question ? question.maxStake : 0)");
  });
});