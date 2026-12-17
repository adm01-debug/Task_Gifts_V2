import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const estado = vi.hoisted(() => ({
  sessao: null as any,
  usuario: null as any,
  chamadas: { getSession: 0, getUser: 0 },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => {
        estado.chamadas.getSession += 1;
        return { data: { session: estado.sessao ? { user: estado.sessao } : null } };
      },
      getUser: async () => {
        estado.chamadas.getUser += 1;
        return { data: { user: estado.usuario } };
      },
    },
  },
}));

import { usuarioDaSessao } from "@/lib/authSessao";

describe("usuarioDaSessao — sessão local em vez de GET /auth/v1/user (etapa 38)", () => {
  beforeEach(() => {
    estado.sessao = null;
    estado.usuario = null;
    estado.chamadas.getSession = 0;
    estado.chamadas.getUser = 0;
  });

  it("devolve o usuário da sessão sem chamar getUser", async () => {
    estado.sessao = { id: "u1", email: "a@b.c" };
    await expect(usuarioDaSessao()).resolves.toMatchObject({ id: "u1" });
    expect(estado.chamadas.getUser).toBe(0);
    expect(estado.chamadas.getSession).toBe(1);
  });

  it("sem sessão devolve null e não bate na rede", async () => {
    await expect(usuarioDaSessao()).resolves.toBeNull();
    expect(estado.chamadas.getUser).toBe(0);
  });

  it("os serviços de BI e roleta não voltam a chamar auth.getUser()", () => {
    // Estas eram as últimas leituras de `user.id` para auditoria que faziam um
    // GET /auth/v1/user antes de cada gravação. Reset de senha e 2FA continuam
    // usando getUser() de propósito (checagem sensível, documentado no helper).
    const arquivos = [
      "src/lib/luckyWheelBudget.ts",
      "src/lib/luckyWheelBudgetWhatIf.ts",
      "src/pages/ExecutiveMonthlyReport.tsx",
      "src/services/uxFeedbackService.ts",
    ];
    for (const arquivo of arquivos) {
      const fonte = readFileSync(join(process.cwd(), arquivo), "utf8");
      expect(fonte, `${arquivo} deve usar usuarioDaSessao()`).toContain("usuarioDaSessao");
      expect(fonte, `${arquivo} não deve chamar auth.getUser()`).not.toMatch(/auth\s*\.\s*getUser\s*\(/);
    }
  });
});
