import { beforeEach, describe, expect, it, vi } from "vitest";
import { kudosService } from "@/services/kudosService";
import { notificationsService } from "@/services/notificationsService";
import { profilesService } from "@/services/profilesService";
import { missionsService } from "@/services/missionsService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), rpc: null as any, calls: [] as any[] };
  const responder = (tabela: string) => {
    const fila = state.filas.get(tabela);
    if (fila && fila.length > 0) return fila.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    if (tabela === "profiles" && state.profilesOverride) return state.profilesOverride;
    const b: any = {};
    for (const op of ["select", "eq", "in", "order", "limit", "delete", "insert", "update"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a }); return b; };
    }
    b.maybeSingle = async () => responder(tabela);
    b.single = async () => responder(tabela);
    b.then = (ok: any, err: any) => Promise.resolve(responder(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (tabela: string) => { state.calls.push({ op: "from", args: [tabela] }); return builder(tabela); },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: db.from, rpc: (...a: any[]) => { db.state.calls.push({ op: "rpc", args: a }); return Promise.resolve(db.state.rpc); } },
}));
vi.mock("@/services/notificationsService", () => ({ notificationsService: { create: vi.fn() } }));
vi.mock("@/services/profilesService", () => ({ profilesService: { getById: vi.fn() } }));
vi.mock("@/services/auditService", () => ({ auditService: { logKudosGiven: vi.fn(), logKudosReceived: vi.fn() } }));
vi.mock("@/services/missionsService", () => ({ missionsService: { incrementByMetricKey: vi.fn() } }));
vi.mock("@/services/achievementsService", () => ({ achievementsService: { checkKudosGivenAchievements: vi.fn(), checkKudosReceivedAchievements: vi.fn() } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

const { supabase } = await import("@/integrations/supabase/client");

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.rpc = null;
  db.state.profilesOverride = null;
});

describe("kudosService — leitura", () => {
  it("lista badges e devolve [] quando o banco traz null", async () => {
    db.ler("kudos_badges", { data: null, error: null });
    await expect(kudosService.getBadges()).resolves.toEqual([]);
  });

  it("propaga erro ao listar badges", async () => {
    db.ler("kudos_badges", { data: null, error: new Error("boom") });


    await expect(kudosService.getBadges()).rejects.toThrow("boom");
  });

  it("getBadgeById devolve null quando não existe", async () => {
    db.ler("kudos_badges", { data: null, error: null });
    await expect(kudosService.getBadgeById("b1")).resolves.toBeNull();
  });

  it("getRecentKudos casa remetente/destinatário com os perfis", async () => {
    db.ler("kudos",
      { data: [{ id: "k1", from_user_id: "u1", to_user_id: "u2", badge: { id: "b1" } }], error: null },
      { data: [{ id: "u1", display_name: "Ana", avatar_url: null }], error: null },
    );

    db.state.profilesOverride = {
      select: (...a: any[]) => {
        db.state.calls.push({ op: "select", args: a });
        return {
          in: async (...i: any[]) => {
            db.state.calls.push({ op: "in", args: i });
            return { data: [{ id: "u1", display_name: "Ana", avatar_url: null }], error: null };
          },
        };
      },
    };

    const [k] = await kudosService.getRecentKudos();

    expect((k as any).from_profile?.display_name).toBe("Ana");
    expect((k as any).to_profile).toBeNull();
    expect((k as any).badge).toEqual({ id: "b1" });
    expect(db.state.calls.some((c: any) => c.op === "in" && c.args[1].length === 2)).toBe(true);
  });

  it("getRecentKudos sem registros devolve []", async () => {
    db.ler("kudos", { data: null, error: null }, { data: null, error: null });
    await expect(kudosService.getRecentKudos()).resolves.toEqual([]);
  });

  it("getKudosReceived e getKudosGiven marcam perfis como null", async () => {
    db.ler("kudos", { data: [{ id: "k1", from_user_id: "u1", to_user_id: "u2" }], error: null });
    const recebidos = await kudosService.getKudosReceived("u2");
    expect(recebidos[0].from_profile).toBeNull();

    db.ler("kudos", { data: null, error: null });
    await expect(kudosService.getKudosGiven("u1")).resolves.toEqual([]);
  });

  it("getKudosCount soma recibados e enviados e trata null como zero", async () => {
    db.ler("kudos",
      { data: null, count: 7, error: null },
      { data: null, count: null, error: null },
    );
    await expect(kudosService.getKudosCount("u1")).resolves.toEqual({ received: 7, given: 0 });
  });

  it("deleteKudos propaga erro", async () => {
    db.ler("kudos", { data: null, error: null });
    await expect(kudosService.deleteKudos("k1")).resolves.toBeUndefined();

    db.ler("kudos", { data: null, error: new Error("sem permissão") });
    await expect(kudosService.deleteKudos("k1")).rejects.toThrow("sem permissão");
  });
});

describe("kudosService.giveKudos", () => {
  const kudo = { from_user_id: "u1", to_user_id: "u2", badge_id: "b1", message: "Mandou bem" };

  it("usa o XP efetivo devolvido pelo servidor na notificação", async () => {
    db.state.rpc = { data: [{ kudos_id: "k1", xp_creditado: 37, xp_repetido: false }], error: null };
    db.ler("kudos", { data: { id: "k1" }, error: null });
    db.ler("kudos_badges", { data: { id: "b1", name: "Mentor" }, error: null });
    vi.mocked(profilesService.getById).mockResolvedValue({ display_name: "Ana" } as any);

    const r = await kudosService.giveKudos(kudo);

    expect(r).toEqual({ kudos: { id: "k1" }, xpCreditado: 37, xpRepetido: false });
    expect(notificationsService.create).toHaveBeenCalledWith(expect.objectContaining({
      title: "🎉 Ana te reconheceu!",
      message: "Você recebeu: Mentor +37 XP",
    }));
  });

  it("XP repetido (combo já usado) não soma no texto da notificação", async () => {
    db.state.rpc = { data: [{ kudos_id: "k1", xp_creditado: 0, xp_repetido: true }], error: null };
    db.ler("kudos", { data: { id: "k1" }, error: null });
    db.ler("kudos_badges", { data: null, error: null });

    const r = await kudosService.giveKudos({ from_user_id: "u1", to_user_id: "u2", message: "Isso" });

    expect(r.xpRepetido).toBe(true);
    expect(notificationsService.create).toHaveBeenCalledWith(expect.objectContaining({
      message: "Você recebeu: Reconhecimento",
    }));
  });

  it("erro da RPC (limite diário) sobe para a UI", async () => {
    db.state.rpc = { data: null, error: new Error("Limite diário de kudos atingido") };
    await expect(kudosService.giveKudos(kudo)).rejects.toThrow("Limite diário");
  });

  it("RPC sem kudos_id não segue adiante", async () => {
    db.state.rpc = { data: [], error: null };
    await expect(kudosService.giveKudos(kudo)).rejects.toThrow("Kudos not created");
  });

  it("falha ao buscar o nome do remetente não impede o kudo", async () => {
    db.state.rpc = { data: [{ kudos_id: "k1", xp_creditado: 10, xp_repetido: false }], error: null };
    db.ler("kudos", { data: { id: "k1" }, error: null });
    vi.mocked(profilesService.getById).mockRejectedValue(new Error("offline"));

    const r = await kudosService.giveKudos({ from_user_id: "u1", to_user_id: "u2", message: "Valeu" });

    expect(r.xpCreditado).toBe(10);
    expect(notificationsService.create).toHaveBeenCalledWith(expect.objectContaining({ title: "🎉 Um colega te reconheceu!" }));
  });

  it("progresso de missão é atualizado para quem deu e quem recebeu", async () => {
    db.state.rpc = { data: [{ kudos_id: "k1", xp_creditado: 5, xp_repetido: false }], error: null };
    db.ler("kudos", { data: { id: "k1" }, error: null });

    await kudosService.giveKudos(kudo);

    expect(missionsService.incrementByMetricKey).toHaveBeenCalledWith("u1", "kudos_given", 1);
    expect(missionsService.incrementByMetricKey).toHaveBeenCalledWith("u2", "kudos_received", 1);
  });

  it("erro em missão/notificação não desfaz o kudo já gravado", async () => {
    db.state.rpc = { data: [{ kudos_id: "k1", xp_creditado: 5, xp_repetido: false }], error: null };
    db.ler("kudos", { data: { id: "k1" }, error: null });
    vi.mocked(notificationsService.create).mockRejectedValue(new Error("push down"));
    vi.mocked(missionsService.incrementByMetricKey).mockRejectedValue(new Error("rpc down"));

    await expect(kudosService.giveKudos(kudo)).resolves.toMatchObject({ xpCreditado: 5 });
  });
});
