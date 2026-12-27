import { describe, expect, it, vi } from "vitest";

const linhas: Record<string, unknown> = {
  certifications: { id: "c1", name: "NR-35", validity_months: null },
  user_certifications: { id: "uc1", user_id: "outro", certification_id: "c1" },
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const b = {
        select: () => b,
        eq: () => b,
        upsert: () => b,
        maybeSingle: async () => ({ data: linhas[tabela], error: null }),
        single: async () => ({ data: linhas[tabela], error: null }),
      };
      return b;
    },
  },
}));
vi.mock("@/services/notificationsService", () => ({
  notificationsService: {
    create: vi.fn(async () => {
      throw new Error("new row violates row-level security policy");
    }),
  },
}));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn() } }));

const { certificationsService } = await import("@/services/certificationsService");

describe("emissão manual de certificação", () => {
  it("o gestor não recebe erro quando só o aviso ao colaborador é recusado", async () => {
    await expect(certificationsService.issueCertification("outro", "c1", "gestor")).resolves.toMatchObject({
      id: "uc1",
    });
  });
});
