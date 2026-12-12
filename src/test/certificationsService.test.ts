import { beforeEach, describe, expect, it, vi } from "vitest";

const ok = (data: unknown) => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = { rows: new Map() };
  const builder = (table: string) => {
    const b = {
      select: () => b,
      eq: () => b,
      not: () => b,
      lte: () => b,
      in: () => b,
      order: () => b,
      limit: () => b,
      maybeSingle: async () => state.rows.get(table) ?? ok(null),
      single: async () => state.rows.get(table) ?? ok(null),
      then: (resolve: (v: unknown) => unknown) => Promise.resolve(state.rows.get(table) ?? ok([])).then(resolve),
    };
    return b;
  };
  return {
    state,
    set: (t: string, r: unknown) => state.rows.set(t, r),
    reset: () => state.rows.clear(),
    from: vi.fn((t: string) => builder(t)),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: db.from, auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) } },
}));
vi.mock("@/services/loggingService", () => ({
  logger: { error: vi.fn(), apiError: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const { certificationsService } = await import("@/services/certificationsService");

describe("certificationsService — certificações a vencer", () => {
  beforeEach(() => db.reset());

  it("junta o dado da certificação em cada registro do usuário", async () => {
    db.set("user_certifications", ok([
      { id: "uc1", certification_id: "c1", expires_at: "2026-02-01" },
    ]));
    db.set("certifications", ok([{ id: "c1", name: "NR-35" }]));

    const lista = await certificationsService.getExpiringCertifications("u1");

    expect(lista).toHaveLength(1);
    expect(lista[0].certification).toMatchObject({ name: "NR-35" });
  });

  it("devolve lista vazia quando o usuário não tem nenhuma a vencer", async () => {
    db.set("user_certifications", ok([]));
    await expect(certificationsService.getExpiringCertifications("u1")).resolves.toEqual([]);
  });

  it("devolve lista vazia (e não estoura) quando a consulta volta nula", async () => {
    db.set("user_certifications", ok(null));
    await expect(certificationsService.getExpiringCertifications("u1")).resolves.toEqual([]);
  });

  it("devolve lista vazia de vencidas quando a consulta volta nula", async () => {
    db.set("user_certifications", ok(null));
    await expect(certificationsService.getExpiredCertifications("u1")).resolves.toEqual([]);
  });

  it("devolve lista vazia de certificações do usuário quando a consulta volta nula", async () => {
    db.set("user_certifications", ok(null));
    await expect(certificationsService.getUserCertifications("u1")).resolves.toEqual([]);
  });

  it("junta a certificação na lista geral do usuário", async () => {
    db.set("user_certifications", ok([{ id: "uc1", certification_id: "c1", issued_at: "2026-01-01" }]));
    db.set("certifications", ok([{ id: "c1", name: "NR-35" }]));
    const lista = await certificationsService.getUserCertifications("u1");
    expect(lista[0].certification).toMatchObject({ name: "NR-35" });
  });

  it("propaga a falha do banco", async () => {
    db.set("user_certifications", { data: null, error: { message: "rls" } });
    await expect(certificationsService.getExpiringCertifications("u1")).rejects.toMatchObject({ message: "rls" });
  });
});
describe("certificationsService — status do time em consultas fixas", () => {
  beforeEach(() => db.reset());

  function montarTime() {
    db.set("team_members", ok([
      { user_id: "u1", department_id: "d1" },
      { user_id: "u2", department_id: "d1" },
      { user_id: "u3", department_id: "d1" },
    ]));
    db.set("profiles", ok([
      { id: "u1", display_name: "Ana" },
      { id: "u2", display_name: "Bia" },
    ]));
    db.set("certifications", ok([{ id: "c1" }, { id: "c2" }]));
    db.set("user_certifications", ok([
      { user_id: "u1", status: "active", certification_id: "c1" },
      { user_id: "u1", status: "active", certification_id: "c2" },
      { user_id: "u2", status: "expired", certification_id: "c1" },
      { user_id: "u3", status: "expiring_soon", certification_id: "c2" },
    ]));
  }

  it("agrupa as certificações do time por pessoa", async () => {
    montarTime();

    const lista = await certificationsService.getTeamCertificationStatus("gestor");

    expect(lista).toEqual([
      expect.objectContaining({ userId: "u1", displayName: "Ana", totalCertifications: 2, activeCertifications: 2, mandatoryMissing: 0 }),
      expect.objectContaining({ userId: "u2", displayName: "Bia", totalCertifications: 1, expiredCertifications: 1, mandatoryMissing: 1 }),
      expect.objectContaining({ userId: "u3", displayName: "Usuário", expiringCertifications: 1, mandatoryMissing: 1 }),
    ]);
  });

  it("consulta certifications uma única vez, não por membro", async () => {
    montarTime();

    await certificationsService.getTeamCertificationStatus("gestor");

    const porCertificacoes = db.from.mock.calls.filter(([t]: [string]) => t === "certifications");
    expect(porCertificacoes).toHaveLength(1);
    const porUserCerts = db.from.mock.calls.filter(([t]: [string]) => t === "user_certifications");
    expect(porUserCerts).toHaveLength(1);
  });

  it("devolve lista vazia quando o time não tem ninguém", async () => {
    db.set("team_members", ok([]));
    db.set("certifications", ok([{ id: "c1" }]));

    await expect(certificationsService.getTeamCertificationStatus("gestor")).resolves.toEqual([]);
  });
});
