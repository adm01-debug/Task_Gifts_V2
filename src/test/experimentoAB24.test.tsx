import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  hashDoExperimento,
  useExperiment,
  varianteDoExperimento,
} from "@/hooks/useExperiment";
import { eventosNaFila, limparEventos } from "@/lib/trackEventos";

/**
 * Anexo A24: teste A/B deterministico no cliente, sem backend novo.
 * O mesmo usuario precisa cair sempre no mesmo grupo.
 */

const VARIANTES = ["tutorial", "checklist"] as const;

describe("sorteio do experimento (A24)", () => {
  it("o mesmo sujeito cai sempre na mesma variante", () => {
    const primeira = varianteDoExperimento("onboarding_abertura", {
      variantes: VARIANTES,
      sujeito: "usuario-123",
    });
    for (let i = 0; i < 50; i += 1) {
      expect(
        varianteDoExperimento("onboarding_abertura", { variantes: VARIANTES, sujeito: "usuario-123" }),
      ).toBe(primeira);
    }
  });

  it("chaves diferentes sorteiam de forma independente", () => {
    const sujeitos = Array.from({ length: 400 }, (_, i) => `usuario-${i}`);
    const gruposA = new Set(sujeitos.map((s) => varianteDoExperimento("experimento_a", { variantes: VARIANTES, sujeito: s })));
    const gruposB = new Set(sujeitos.map((s) => varianteDoExperimento("experimento_b", { variantes: VARIANTES, sujeito: s })));
    expect(gruposA.size).toBe(2);
    expect(gruposB.size).toBe(2);
  });

  it("divide a base perto de meio a meio", () => {
    const sujeitos = Array.from({ length: 1000 }, (_, i) => `pessoa-${i}`);
    const controle = sujeitos.filter(
      (s) => varianteDoExperimento("divisao", { variantes: VARIANTES, sujeito: s }) === "tutorial",
    ).length;
    expect(controle).toBeGreaterThan(350);
    expect(controle).toBeLessThan(650);
  });

  it("sem usuario identificado fica sempre no controle", () => {
    expect(varianteDoExperimento("x", { variantes: VARIANTES })).toBe("tutorial");
    expect(varianteDoExperimento("x", { variantes: VARIANTES, sujeito: null })).toBe("tutorial");
  });

  it("pesos invalidos caem para partes iguais, sem quebrar", () => {
    const comPesoErrado = varianteDoExperimento("x", {
      variantes: VARIANTES,
      pesos: [1],
      sujeito: "abc",
    });
    const semPeso = varianteDoExperimento("x", { variantes: VARIANTES, sujeito: "abc" });
    expect(comPesoErrado).toBe(semPeso);

    const comPesoNegativo = varianteDoExperimento("x", {
      variantes: VARIANTES,
      pesos: [-5, 1],
      sujeito: "abc",
    });
    expect(comPesoNegativo).toBe(semPeso);
  });

  it("peso maior concentra mais gente naquela variante", () => {
    const sujeitos = Array.from({ length: 1000 }, (_, i) => `p-${i}`);
    const controle = sujeitos.filter(
      (s) => varianteDoExperimento("pesado", { variantes: VARIANTES, pesos: [90, 10], sujeito: s }) === "tutorial",
    ).length;
    expect(controle).toBeGreaterThan(800);
  });

  it("hash e estavel e positivo", () => {
    expect(hashDoExperimento("abc")).toBe(hashDoExperimento("abc"));
    expect(hashDoExperimento("abc")).not.toBe(hashDoExperimento("abd"));
    expect(hashDoExperimento("qualquer")).toBeGreaterThanOrEqual(0);
  });
});

describe("hook do experimento (A24)", () => {
  it("conta a exposicao uma unica vez", () => {
    limparEventos();
    const { result } = renderHook(() =>
      useExperiment("onboarding_abertura", { variantes: VARIANTES, sujeito: "usuario-123" }),
    );

    expect(result.current.ativo).toBe(true);
    act(() => {
      result.current.expor();
      result.current.expor();
    });

    const exposicoes = eventosNaFila().filter((e) => e.evento === "experimento_exposicao");
    expect(exposicoes).toHaveLength(1);
    expect(exposicoes[0].dados).toMatchObject({
      chave: "onboarding_abertura",
      variante: result.current.variante,
    });
  });

  it("sem usuario nao conta exposicao e fica no controle", () => {
    limparEventos();
    const { result } = renderHook(() =>
      useExperiment("onboarding_abertura", { variantes: VARIANTES }),
    );

    expect(result.current.ativo).toBe(false);
    expect(result.current.ehControle).toBe(true);
    expect(result.current.ehVariante("tutorial")).toBe(true);
    act(() => {
      result.current.expor();
    });
    expect(eventosNaFila().filter((e) => e.evento === "experimento_exposicao")).toHaveLength(0);
  });
});
