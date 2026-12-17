import { describe, expect, it } from "vitest";
import { forgotPasswordSchema, resetPasswordSchema } from "@/lib/validations";

/**
 * A21: as telas de senha reescreviam o schema que ja existia no central. Se a
 * regra mudar, precisa mudar num lugar so' — este contrato quebra se alguem
 * voltar a soltar a regra dentro da tela.
 */
describe("schemas centrais de senha (A21)", () => {
  it("forgotPasswordSchema normaliza o email", () => {
    const r = forgotPasswordSchema.safeParse({ email: "  Maria@Exemplo.COM " });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe("maria@exemplo.com");
  });

  it("forgotPasswordSchema recusa email invalido", () => {
    expect(forgotPasswordSchema.safeParse({ email: "sem-arroba" }).success).toBe(false);
  });

  it("resetPasswordSchema exige senha forte", () => {
    expect(resetPasswordSchema.safeParse({ password: "12345678", confirmPassword: "12345678" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: "Abcdef1!", confirmPassword: "Abcdef1!" }).success).toBe(true);
  });

  it("resetPasswordSchema recusa confirmacao diferente", () => {
    const r = resetPasswordSchema.safeParse({ password: "Abcdef1!", confirmPassword: "Abcdef2!" });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.path[0] === "confirmPassword")).toBe(true);
    }
  });
});
