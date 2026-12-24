import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

describe("E104 — números e enfeites da coluna direita da home", () => {
  it("o relógio do ponto não é o maior texto da página", () => {
    const ponto = ler("src/components/AttendanceModule.tsx");
    expect(ponto).not.toContain("text-5xl");
    expect(ponto).toContain("text-metrica font-bold text-foreground tabular-nums");
  });

  it("o contador de sequência do ponto usa a escala metrica", () => {
    const ponto = ler("src/components/AttendanceModule.tsx");
    expect(ponto).not.toContain("text-4xl font-bold text-warning-strong");
    expect(ponto).toContain("text-metrica font-bold text-warning-strong tabular-nums");
  });

  it("o multiplicador do combo usa a escala metrica", () => {
    const combo = ler("src/components/ComboIndicator.tsx");
    expect(combo).not.toContain("text-4xl font-bold ${currentTier.color}");
    expect(combo).toContain("text-metrica font-bold tabular-nums ${currentTier.color}");
  });

  it("o número da sequência fica ao lado da chama, não por cima", () => {
    const streak = ler("src/components/ui/streak-tracker.tsx");
    expect(streak).not.toContain("w-24 h-24");
    expect(streak).toContain('"w-14 h-14 shrink-0 rounded-full flex items-center justify-center"');
    expect(streak).toContain('className={cn("w-6 h-6", currentLevel.color)}');
    expect(streak).not.toContain("absolute -bottom-2 left-1/2 -translate-x-1/2");
  });

  it("os marcos quebram linha em vez de rolar e os futuros continuam legíveis", () => {
    const streak = ler("src/components/ui/streak-tracker.tsx");
    expect(streak).not.toContain("flex gap-2 overflow-x-auto pb-1");
    expect(streak).toContain('<div className="flex flex-wrap gap-2">');
    expect(streak).not.toContain('"opacity-50"');
  });
});