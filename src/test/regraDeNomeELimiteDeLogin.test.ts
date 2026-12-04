import { describe, expect, it } from "vitest";
import { displayNameSchema, tentativasRestantes, MAX_TENTATIVAS_LOGIN } from "@/lib/authValidations";

describe("nome de cadastro aceita nomes brasileiros reais", () => {
  it.each(["Ana-Maria D'Ávila", "José Jr.", "Conceição", "Luís Fernando", "Maria de Fátima"])(
    "aceita %s",
    (nome) => {
      expect(displayNameSchema.safeParse(nome).success).toBe(true);
    },
  );

  it.each(["Ana 123", "Maria@Silva", "3 Marcos", "×÷"])("recusa %s", (nome) => {
    const resultado = displayNameSchema.safeParse(nome);
    expect(resultado.success).toBe(false);
    if (!resultado.success) expect(resultado.error.issues[0].message).toBe("Nome deve conter apenas letras");
  });
});

describe("tentativas restantes do login", () => {
  it("usa o limite do banco e nunca mostra número negativo", () => {
    expect(tentativasRestantes({ failed_attempts: 3 })).toBe(MAX_TENTATIVAS_LOGIN - 3);
    expect(tentativasRestantes({ failed_attempts: MAX_TENTATIVAS_LOGIN })).toBe(0);
    expect(tentativasRestantes({ failed_attempts: 12 })).toBe(0);
  });

  it("sem estado do banco não inventa contagem", () => {
    expect(tentativasRestantes(null)).toBeNull();
    expect(tentativasRestantes({})).toBeNull();
  });
});
