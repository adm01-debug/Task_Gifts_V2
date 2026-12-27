import { describe, expect, it } from "vitest";

import {
  CHAVE_DESTINO_POS_LOGIN,
  VALIDADE_DESTINO_MS,
  destinoPosLogin,
  destinoSeguro,
  guardarDestinoOAuth,
  lerDestinoOAuth,
} from "@/lib/redirecionamentoSeguro";

/**
 * ProtectedRoute monta /auth?redirect=<caminho> e o Auth navega para esse
 * valor depois do login. Sem validação, um link enviado por e-mail
 * (/auth?redirect=https://site-falso.com) leva o usuário para fora do app
 * logo depois de ele digitar a senha.
 */
describe("destino seguro do ?redirect=", () => {
  it("aceita caminho interno, com query e hash", () => {
    expect(destinoSeguro("/loja")).toBe("/loja");
    expect(destinoSeguro("/trails/abc?tab=2")).toBe("/trails/abc?tab=2");
    expect(destinoSeguro("/perfil#config")).toBe("/perfil#config");
    expect(destinoSeguro(encodeURIComponent("/loja"))).toBe("/loja");
  });

  it("recusa URL absoluta e protocol-relative", () => {
    expect(destinoSeguro("https://site-falso.com")).toBe("/");
    expect(destinoSeguro("//site-falso.com")).toBe("/");
    expect(destinoSeguro("http://localhost:8080/x")).toBe("/");
    expect(destinoSeguro(encodeURIComponent("//site-falso.com"))).toBe("/");
  });

  it("recusa esquema perigoso e barra invertida", () => {
    expect(destinoSeguro("javascript:alert(1)")).toBe("/");
    expect(destinoSeguro("/\\site-falso.com")).toBe("/");
    expect(destinoSeguro("/x\nSet-Cookie: a=b")).toBe("/");
  });

  it("recusa as próprias rotas de login (senão vira loop)", () => {
    expect(destinoSeguro("/auth")).toBe("/");
    expect(destinoSeguro("/reset-password")).toBe("/");
    expect(destinoSeguro("/forgot-password?x=1")).toBe("/");
  });

  it("vazio, nulo ou lixo cai no padrão", () => {
    expect(destinoSeguro(null)).toBe("/");
    expect(destinoSeguro("")).toBe("/");
    expect(destinoSeguro("%E0%A4%A")).toBe("/"); // decodeURIComponent lança
    expect(destinoSeguro("loja")).toBe("/");
  });
});

describe("destino depois do login", () => {
  it("aceita o deep link que o ProtectedRoute montou", () => {
    expect(destinoPosLogin("?redirect=%2Floja")).toBe("/loja");
    expect(destinoPosLogin("?redirect=%2Fcampanhas%2Fabc%3Ftab%3D2")).toBe("/campanhas/abc?tab=2");
  });

  it("casos negativos caem no padrao", () => {
    expect(destinoPosLogin("?redirect=//evil.com")).toBe("/");
    expect(destinoPosLogin("?redirect=https://evil.com")).toBe("/");
    expect(destinoPosLogin("?redirect=%2Fauth")).toBe("/");
    expect(destinoPosLogin("?redirect=")).toBe("/");
    expect(destinoPosLogin("")).toBe("/");
  });

  it("o App chama no render: não pode apagar o destino guardado pelo Google", () => {
    guardarDestinoOAuth("/loja");
    expect(destinoPosLogin("")).toBe("/");
    expect(destinoPosLogin("?redirect=%2F")).toBe("/");
    expect(lerDestinoOAuth()).toBe("/loja");
  });

  it("destino do Google mantém a query, tem validade e passa pela validação", () => {
    guardarDestinoOAuth("/pesquisas/12?aba=resultados");
    expect(lerDestinoOAuth()).toBe("/pesquisas/12?aba=resultados");

    sessionStorage.setItem(CHAVE_DESTINO_POS_LOGIN, JSON.stringify({ p: "/loja", t: Date.now() - VALIDADE_DESTINO_MS - 1 }));
    expect(lerDestinoOAuth()).toBeNull();

    guardarDestinoOAuth("//evil.com");
    expect(lerDestinoOAuth()).toBeNull();
    guardarDestinoOAuth("/reset-password");
    expect(lerDestinoOAuth()).toBeNull();
    guardarDestinoOAuth("/loja");
    guardarDestinoOAuth("");
    expect(sessionStorage.getItem(CHAVE_DESTINO_POS_LOGIN)).toBeNull();
  });
});
