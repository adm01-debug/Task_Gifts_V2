import { describe, expect, it } from "vitest";
import { calcularPontuacaoSeguranca } from "@/lib/pontuacaoSeguranca";

const contaDesprotegida = {
  is2FAEnabled: false,
  hasPasskeys: false,
  trustedDevices: 0,
  unresolvedAlerts: 1,
  failedLogins: 3,
};

describe("calcularPontuacaoSeguranca", () => {
  it("conta sem protecao nenhuma fica na base", () => {
    expect(calcularPontuacaoSeguranca(contaDesprotegida)).toBe(30);
  });

  it("dados ainda nao carregados nao viram pontos de bonus", () => {
    const semDados = calcularPontuacaoSeguranca({
      ...contaDesprotegida,
      unresolvedAlerts: null,
      failedLogins: null,
    });

    expect(semDados).toBe(30);
    expect(semDados).toBe(calcularPontuacaoSeguranca(contaDesprotegida));
  });

  it("soma os controles ativos e satura em 100", () => {
    expect(
      calcularPontuacaoSeguranca({
        is2FAEnabled: true,
        hasPasskeys: true,
        trustedDevices: 2,
        unresolvedAlerts: 0,
        failedLogins: 0,
      }),
    ).toBe(30 + 25 + 20 + 4 + 10 + 5);

    expect(
      calcularPontuacaoSeguranca({
        is2FAEnabled: true,
        hasPasskeys: true,
        trustedDevices: 99,
        unresolvedAlerts: 0,
        failedLogins: 0,
      }),
    ).toBe(100);
  });
});
