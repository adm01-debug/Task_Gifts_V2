import { beforeEach, describe, expect, it } from "vitest";

import {
  aguardandoSegundoFator,
  iniciarVerificacao,
  limparPendencia,
  loginPendente,
  marcarPendente,
} from "@/lib/pendingTwoFactor";

/**
 * O fluxo real: signInWithPassword cria a sessão ANTES de o app saber se há
 * 2FA. Sem este estado fora do componente, o guard de App.tsx desmonta o Auth
 * nesse intervalo e a tela do código some junto com o pendingUserId.
 */
describe("login aguardando segundo fator", () => {
  beforeEach(() => limparPendencia());

  it("começa limpo", () => {
    expect(aguardandoSegundoFator()).toBe(false);
    expect(loginPendente()).toBeNull();
  });

  it("segura o redirecionamento desde ANTES de saber se há 2FA", () => {
    iniciarVerificacao();
    expect(aguardandoSegundoFator()).toBe(true);
    expect(loginPendente()).toBeNull(); // ainda não sabemos o usuário
  });

  it("sem 2FA, limpar libera o redirecionamento", () => {
    iniciarVerificacao();
    limparPendencia();
    expect(aguardandoSegundoFator()).toBe(false);
  });

  it("com 2FA, guarda o necessário para o Auth remontado retomar a tela", () => {
    marcarPendente({ userId: "u1", email: "pessoa@empresa.com", senha: "s3nh4" });
    expect(aguardandoSegundoFator()).toBe(true);
    expect(loginPendente()).toEqual({ userId: "u1", email: "pessoa@empresa.com", senha: "s3nh4" });
  });

  it("aprovado ou cancelado, o estado some", () => {
    marcarPendente({ userId: "u1", email: "a@b.c", senha: "x" });
    limparPendencia();
    expect(aguardandoSegundoFator()).toBe(false);
    expect(loginPendente()).toBeNull();
  });

  it("nada é escrito em storage (o segredo morre com a aba)", () => {
    marcarPendente({ userId: "u1", email: "a@b.c", senha: "s3nh4" });
    const tudo = JSON.stringify({ ...localStorage, ...sessionStorage });
    expect(tudo).not.toContain("s3nh4");
    expect(tudo).not.toContain("u1");
  });
});
