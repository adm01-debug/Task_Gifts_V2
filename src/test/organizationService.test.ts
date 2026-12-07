import { beforeEach, describe, expect, it, vi } from "vitest";
import { organizationService } from "@/services/organizationService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], storage: { resp: { data: { signedUrl: "" }, error: null }, calls: [] as any[] } };
  const proxima = (tabela: string) => {
    const f = state.filas.get(tabela);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err) };
    for (const op of ["select", "eq", "insert", "update"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = async () => proxima(tabela);
    return b;
  };
  const bucket = (nome: string) => ({
    upload: (...a: any[]) => { state.storage.calls.push({ op: "upload", args: a, nome }); return Promise.resolve({ error: null }); },
    createSignedUrl: (...a: any[]) => { state.storage.calls.push({ op: "signed", args: a, nome }); return Promise.resolve(state.storage.resp); },
  });
  return {
    state,
    from: (t: string) => builder(t),
    storage: { from: bucket },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, storage: db.storage } }));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.storage.calls.length = 0;
  db.state.storage.resp = { data: { signedUrl: "https://cdn/logo.png" }, error: null };
});

describe("organizationService — domínio", () => {
  it("normaliza hostname para minúsculas sem www", async () => {
    db.ler("organizations", { data: { id: "o1" }, error: null });

    const r = await organizationService.getOrganizationByHostname("WWW.Promo.COM.br");

    expect(r?.id).toBe("o1");
    expect(db.tabela("organizations").find((c: any) => c.op === "eq").args).toEqual(["custom_domain", "promo.com.br"]);
  });

  it("devolve null quando não há organização ou dá erro", async () => {
    db.ler("organizations", { data: null, error: null });
    await expect(organizationService.getOrganizationByHostname("x.com")).resolves.toBeNull();

    db.ler("organizations", { data: null, error: new Error("rls") });
    await expect(organizationService.getOrganizationByHostname("x.com")).resolves.toBeNull();
  });
});

describe("organizationService — vínculo do usuário", () => {
  it("segue o vínculo para buscar a organização", async () => {
    db.ler("org_members", { data: { org_id: "o1" }, error: null });
    db.ler("organizations", { data: { id: "o1", name: "Promo" }, error: null });

    const r = await organizationService.getMyOrganization("u1");

    expect(r?.name).toBe("Promo");
    expect(db.tabela("organizations").find((c: any) => c.op === "eq").args).toEqual(["id", "o1"]);
  });

  it("devolve null sem vínculo e não consulta organizações", async () => {
    db.ler("org_members", { data: null, error: null });

    await expect(organizationService.getMyOrganization("u1")).resolves.toBeNull();
    expect(db.tabela("organizations")).toHaveLength(0);
  });

  it("devolve null quando o vínculo falha", async () => {
    db.ler("org_members", { data: null, error: new Error("rls") });
    await expect(organizationService.getMyOrganization("u1")).resolves.toBeNull();
  });

  it("devolve null quando a organização não existe", async () => {
    db.ler("org_members",
      { data: { org_id: "o1" }, error: null },
      { data: null, error: null },
    );
    await expect(organizationService.getMyOrganization("u1")).resolves.toBeNull();
  });
});

describe("organizationService — atualização", () => {
  it("grava o snapshot antes de aplicar a mudança", async () => {
    const atual = { id: "o1", primary_color: "#000" };
    db.ler("organizations",
      { data: atual, error: null },
      { data: { id: "o1", primary_color: "#fff" }, error: null },
    );
    db.ler("org_theme_history", { data: null, error: null });

    const r = await organizationService.updateOrganization("o1", { primary_color: "#fff" }, "u1");

    expect(r.primary_color).toBe("#fff");
    const snap = db.tabela("org_theme_history").find((c: any) => c.op === "insert").args[0];
    expect(snap).toEqual({ org_id: "o1", snapshot: atual, changed_by: "u1" });
  });

  it("sem organização atual não grava snapshot", async () => {
    db.ler("organizations",
      { data: null, error: null },
      { data: { id: "o1" }, error: null },
    );

    await organizationService.updateOrganization("o1", { name: "X" }, "u1");

    expect(db.tabela("org_theme_history")).toHaveLength(0);
  });

  it("propaga o erro do update", async () => {
    db.ler("organizations",
      { data: { id: "o1" }, error: null },
      { data: null, error: new Error("apenas admin") },
    );
    db.ler("org_theme_history", { data: null, error: null });

    await expect(organizationService.updateOrganization("o1", { name: "X" }, "u1")).rejects.toThrow("apenas admin");
  });
});

describe("organizationService — upload", () => {
  const file = (nome: string, tipo = "image/png") => new File(["x"], nome, { type: tipo });

  it("envia com caminho por organização e devolve o caminho (não a URL de 1 ano)", async () => {
    const caminho = await organizationService.uploadAsset("o1", file("logo.svg", "image/svg+xml"), "logo");

    expect(caminho).toMatch(/^o1\/logo-\d+\.svg$/);
    const up = db.state.storage.calls.find((c: any) => c.op === "upload");
    expect(up.nome).toBe("org-assets");
    expect(up.args[0]).toBe(caminho);
    expect(up.args[1]).toBeInstanceOf(File);
    expect(up.args[2]).toEqual({ upsert: true, contentType: "image/svg+xml" });

    // Assinar no upload é o que gravava a URL com validade de 1 ano no banco.
    expect(db.state.storage.calls.find((c: any) => c.op === "signed")).toBeUndefined();
  });

  it("preserva a extensão informada no nome", async () => {
    await organizationService.uploadAsset("o1", file("icone.webp", "image/webp"), "favicon");

    const up = db.state.storage.calls.find((c: any) => c.op === "upload");
    expect(up.args[0]).toMatch(/^o1\/favicon-\d+\.webp$/);
    expect(up.args[2]).toEqual({ upsert: true, contentType: "image/webp" });
  });

  it("assina o caminho sob demanda para exibir no <img>", async () => {
    const url = await organizationService.assinarLogo("o1/logo-1.svg");

    expect(url).toBe("https://cdn/logo.png");
    const sig = db.state.storage.calls.find((c: any) => c.op === "signed");
    expect(sig.nome).toBe("org-assets");
    expect(sig.args[0]).toBe("o1/logo-1.svg");
    expect(sig.args[1]).toBe(60 * 60 * 24 * 365);
  });

  it("propaga erro de upload", async () => {
    const supabaseMod = await import("@/integrations/supabase/client");
    const original = supabaseMod.supabase.storage.from;
    (supabaseMod.supabase.storage as any).from = () => ({
      upload: () => Promise.resolve({ error: new Error("tamanho excedido") }),
      createSignedUrl: () => Promise.resolve({ data: null, error: null }),
    });

    await expect(organizationService.uploadAsset("o1", file("a.png"), "logo")).rejects.toThrow("tamanho excedido");

    (supabaseMod.supabase.storage as any).from = original;
  });
});
