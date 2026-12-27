import { describe, expect, it, vi } from "vitest";

const linhas: Record<string, unknown> = {
  certifications: { id: "c1", name: "NR-35", validity_months: null },
  user_certifications: {
    id: "uc1",
    user_id: "outro",
    certification_id: "c1",
    renewal_count: 0,
    certifications: { name: "NR-35", validity_months: 12 },
  },
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const b = {
        select: () => b,
        eq: () => b,
        upsert: () => b,
        update: () => b,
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
const { notificationsService } = await import("@/services/notificationsService");

describe("emissão manual de certificação", () => {
  it("o gestor não recebe erro quando só o aviso ao colaborador é recusado", async () => {
    await expect(certificationsService.issueCertification("outro", "c1", "gestor")).resolves.toMatchObject({
      id: "uc1",
    });
  });

  // O banco já avisou na emissão com data = { certification_id }; repetir o mesmo
  // data bate no índice único de `notifications`.
  it("renovar não vira erro pelo aviso, e o aviso não repete o data da emissão", async () => {
    await expect(certificationsService.renewCertification("uc1")).resolves.toMatchObject({ id: "uc1" });
    expect(vi.mocked(notificationsService.create).mock.lastCall?.[0].data).toEqual({
      certification_id: "c1",
      renewal_count: 1,
    });
  });
});
