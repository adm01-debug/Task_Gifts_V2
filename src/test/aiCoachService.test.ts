import { beforeEach, describe, expect, it, vi } from "vitest";
import { aiCoachService } from "@/services/aiCoachService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (tabela: string) => {
    const f = state.filas.get(tabela);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err) };
    for (const op of ["select", "eq", "order", "limit", "insert", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.single = async () => proxima(tabela);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

const dep = vi.hoisted(() => ({ apiError: vi.fn(), toastError: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: dep.apiError, error: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { error: dep.toastError } }));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  dep.apiError.mockReset();
  dep.toastError.mockReset();
});

describe("aiCoachService — leitura", () => {
  it("getMessages ordena do mais antigo e aplica o limite", async () => {
    db.ler("ai_coach_messages", { data: [{ id: "m1" }], error: null });

    const r = await aiCoachService.getMessages("u1");

    expect(r).toHaveLength(1);
    const c = db.tabela("ai_coach_messages");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: true }]);
    expect(c.find((x: any) => x.op === "limit").args).toEqual([50]);
  });

  it("getMessages aceita limite customizado e devolve [] sem dado", async () => {
    db.ler("ai_coach_messages", { data: null, error: null });

    await expect(aiCoachService.getMessages("u1", 5)).resolves.toEqual([]);
    expect(db.tabela("ai_coach_messages").find((x: any) => x.op === "limit").args).toEqual([5]);
  });

  it("getMessages engole o erro, avisa e devolve []", async () => {
    db.ler("ai_coach_messages", { data: null, error: new Error("rls") });

    await expect(aiCoachService.getMessages("u1")).resolves.toEqual([]);
    expect(dep.apiError).toHaveBeenCalled();
    expect(dep.toastError).toHaveBeenCalled();
  });
});

describe("aiCoachService — escrita", () => {
  it("saveMessage grava papel e conteúdo", async () => {
    db.ler("ai_coach_messages", { data: { id: "m1", role: "user", content: "oi" }, error: null });

    const r = await aiCoachService.saveMessage("u1", "user", "oi");

    expect(r?.content).toBe("oi");
    expect(db.tabela("ai_coach_messages").find((x: any) => x.op === "insert").args[0])
      .toEqual({ user_id: "u1", role: "user", content: "oi" });
  });

  it("saveMessage devolve null e avisa em erro", async () => {
    db.ler("ai_coach_messages", { data: null, error: new Error("boom") });

    await expect(aiCoachService.saveMessage("u1", "assistant", "x")).resolves.toBeNull();
    expect(dep.toastError).toHaveBeenCalled();
  });

  it("clearHistory devolve true ao limpar", async () => {
    db.ler("ai_coach_messages", { data: null, error: null });

    await expect(aiCoachService.clearHistory("u1")).resolves.toBe(true);
    expect(db.tabela("ai_coach_messages").find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
  });

  it("clearHistory devolve false em erro sem avisar", async () => {
    db.ler("ai_coach_messages", { data: null, error: new Error("rls") });

    await expect(aiCoachService.clearHistory("u1")).resolves.toBe(false);
    expect(dep.toastError).not.toHaveBeenCalled();
  });
});
