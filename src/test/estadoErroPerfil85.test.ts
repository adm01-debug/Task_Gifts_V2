import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Etapa 85: falha ao carregar o perfil nao pode virar "0 XP / 0 dias / 0 coins".
const fonte = readFileSync(path.resolve(process.cwd(), "src/pages/Profile.tsx"), "utf8");

describe("etapa 85: perfil com erro de carga", () => {
  it("consome o estado de erro da consulta do perfil", () => {
    expect(fonte).toMatch(/useCurrentProfile\(\)/);
    expect(fonte).toMatch(/isError:\s*erroPerfil/);
    expect(fonte).toMatch(/refetch:\s*recarregarPerfil/);
  });

  it("renderiza ErrorState com retry em vez dos numeros", () => {
    expect(fonte).toContain('from "@/components/ui/error-state"');
    expect(fonte).toMatch(/erroPerfil && !profile/);
    expect(fonte).toMatch(/onRetry=/);
    expect(fonte).toContain("Não foi possível carregar seu perfil");
  });

  it("o guard de erro vem antes dos cards de estatistica", () => {
    const posGuard = fonte.indexOf("erroPerfil && !profile");
    const posStats = fonte.indexOf("const stats = [");
    expect(posGuard).toBeGreaterThan(-1);
    expect(posStats).toBeGreaterThan(-1);
    expect(posGuard).toBeLessThan(posStats);
  });
});
