import { describe, expect, it } from "vitest";

import { destinoSeguro } from "@/lib/redirecionamentoSeguro";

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
