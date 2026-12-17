import { beforeEach, describe, expect, it, vi } from "vitest";

type Res = { data: unknown; error: unknown };
const ok = (data: unknown): Res => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = { rows: new Map<string, unknown>(), upserts: [] as unknown[], deletes: [] as unknown[], rpcCalls: [] as unknown[] };
  const builder = (table: string) => {
    const b = {
      select: () => b,
      eq: () => b,
      not: () => b,
      lte: () => b,
      in: () => b,
      or: () => b,
      order: () => b,
      limit: () => b,
      insert: () => b,
      update: () => b,
      upsert: (payload: unknown, opts: unknown) => {
        state.upserts.push({ table, payload, opts });
        return b;
      },
      delete: () => {
        state.deletes.push({ table });
        return b;
      },
      maybeSingle: async () => state.rows.get(table) ?? ok(null),
      single: async () => state.rows.get(table) ?? ok(null),
      then: (resolve: (v: any) => unknown) => Promise.resolve(state.rows.get(table) ?? ok([])).then(resolve),
    };
    return b;
  };
  return {
    state,
    set: (t: string, r: unknown) => state.rows.set(t, r),
    reset: () => { state.rows.clear(); state.upserts.length = 0; state.deletes.length = 0; state.rpcCalls.length = 0; },
    from: vi.fn((t: string) => builder(t)),
    rpc: vi.fn(async (fn: string, args: unknown) => { state.rpcCalls.push({ fn, args }); return ok(null); }),
    user: { current: { id: "u1" } as { id: string } | null },
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: db.from, rpc: db.rpc, auth: { getUser: async () => ({ data: { user: db.user.current } }) } },
}));

const { announcementsService } = await import("@/services/announcementsService");

describe("announcementsService", () => {
  beforeEach(() => {
    db.reset();
    db.user.current = { id: "u1" };
    vi.clearAllMocks();
  });

  it("marca como lida a que o usuário já leu e junta as reações por aviso", async () => {
    db.set("announcements", ok([{ id: "a1", title: "Novo" }, { id: "a2", title: "Velho" }]));
    db.set("announcement_reads", ok([{ announcement_id: "a1" }]));
    db.set("announcement_reactions", ok([
      { id: "r1", announcement_id: "a1", emoji: "👏" },
      { id: "r2", announcement_id: "a1", emoji: "🔥" },
    ]));

    const lista = await announcementsService.getAnnouncements();

    expect(lista.map((a) => a.is_read)).toEqual([true, false]);
    expect(lista[0].reactions).toHaveLength(2);
    expect(lista[1].reactions).toEqual([]);
  });

  it("sem sessão não consulta leituras e retorna tudo como não lido", async () => {
    db.user.current = null;
    db.set("announcements", ok([{ id: "a1" }]));

    const lista = await announcementsService.getAnnouncements();

    expect(lista[0].is_read).toBe(false);
    expect(db.from).not.toHaveBeenCalledWith("announcement_reads");
  });

  it("propaga a falha ao listar avisos", async () => {
    db.set("announcements", { data: null, error: { message: "rls" } });
    await expect(announcementsService.getAnnouncements()).rejects.toMatchObject({ message: "rls" });
  });

  it("registra a leitura de forma idempotente (ignora duplicata)", async () => {
    await announcementsService.markAsRead("a1");
    expect(db.state.upserts[0]).toMatchObject({
      table: "announcement_reads",
      payload: { announcement_id: "a1", user_id: "u1" },
      opts: { onConflict: "announcement_id,user_id", ignoreDuplicates: true },
    });
    // A contagem de visualizações só sobe depois de registrar a leitura.
    expect(db.state.rpcCalls[0]).toEqual({
      fn: "increment_announcement_views",
      args: { announcement_id: "a1" },
    });
  });

  it("não registra leitura sem sessão", async () => {
    db.user.current = null;
    await announcementsService.markAsRead("a1");
    expect(db.state.upserts).toEqual([]);
    expect(db.state.rpcCalls).toEqual([]);
  });

  it("contabiliza os não lidos", () => {
    const avisos = [{ is_read: false }, { is_read: true }, { is_read: false }] as never;
    expect(announcementsService.getUnreadCount(avisos)).toBe(2);
  });

  it("devolve zero quando não há aviso", () => {
    expect(announcementsService.getUnreadCount([])).toBe(0);
  });

  it("cria aviso com o autor da sessão", async () => {
    db.set("announcements", ok({ id: "a9", author_id: "u1" }));
    const criado = await announcementsService.createAnnouncement({ title: "Sprint" } as never);
    expect(criado).toMatchObject({ id: "a9" });
  });

  it("não cria aviso sem sessão", async () => {
    db.user.current = null;
    await expect(announcementsService.createAnnouncement({ title: "X" } as never)).rejects.toThrow("Sessão expirada");
  });

  it("apaga o aviso pelo id", async () => {
    await announcementsService.deleteAnnouncement("a1");
    expect(db.state.deletes).toEqual([{ table: "announcements" }]);
  });
});