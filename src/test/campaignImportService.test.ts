import { beforeEach, describe, expect, it, vi } from "vitest";
import { campaignImportService } from "@/services/campaignImportService";
import type { ParseResult, ParsedResultRow, ResolvedResultRow } from "@/lib/campaignImport";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], user: { id: "admin1" } };
  const proxima = (chave: string) => {
    const f = state.filas.get(chave);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "insert", "update", "eq", "neq", "order", "limit", "range"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = () => Promise.resolve(proxima(tabela));
    b.then = (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args], tabela: "rpc" });
      return Promise.resolve(proxima(`rpc:${nome}`));
    },
    auth: { getUser: () => Promise.resolve({ data: { user: state.user } }) },
    ler: (chave: string, ...rs: any[]) => state.filas.set(chave, rs),
    ops: (t: string, op: string) => state.calls.filter((c: any) => c.tabela === t && c.op === op),
    rpcs: (nome: string) => state.calls.filter((c: any) => c.op === "rpc" && c.args[0] === nome),
  };
});

const espiao = vi.hoisted(() => ({ apiError: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc, auth: db.auth } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: espiao.apiError } }));

const DIRETORIO = [{ id: "u1", email: "ana@promo.com", display_name: "Ana" }];

function linha(over: Partial<ParsedResultRow> = {}): ParsedResultRow {
  return {
    rowNumber: 2,
    sellerIdentifier: "ana@promo.com",
    amount: 100,
    referenceDate: "2026-12-01",
    externalReference: null,
    dedupeKey: "k1",
    status: "valid",
    errorReason: null,
    ...over,
  };
}

function parse(rows: ParsedResultRow[]): ParseResult {
  const validas = rows.filter((r) => r.status === "valid");
  return {
    rows,
    totalRows: rows.length,
    validRows: validas.length,
    errorRows: rows.length - validas.length,
    totalAmount: validas.reduce((a, r) => a + r.amount, 0),
    detectedColumns: {} as any,
  };
}

function resolvida(over: Partial<ResolvedResultRow> = {}): ResolvedResultRow {
  return { ...linha(), userId: "u1", ...over } as ResolvedResultRow;
}

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.user = { id: "admin1" };
  espiao.apiError.mockClear();
});

describe("campaignImportService.loadDirectory", () => {
  it("usa a RPC administrativa (dados pessoais não são lidos direto em profiles)", async () => {
    db.ler("rpc:admin_profile_directory", { data: DIRETORIO, error: null });

    await expect(campaignImportService.loadDirectory()).resolves.toEqual(DIRETORIO);
    expect(db.ops("profiles", "select")).toHaveLength(0);
  });

  it("lista vazia vira array vazio", async () => {
    db.ler("rpc:admin_profile_directory", { data: null, error: null });

    await expect(campaignImportService.loadDirectory()).resolves.toEqual([]);
  });

  it("erro da RPC é propagado", async () => {
    const erro = new Error("sem permissao");
    db.ler("rpc:admin_profile_directory", { data: null, error: erro });

    await expect(campaignImportService.loadDirectory()).rejects.toBe(erro);
  });
});

describe("campaignImportService.resolveParsed", () => {
  it("resolve identificadores contra o diretório sem gravar nada", async () => {
    db.ler("rpc:admin_profile_directory", { data: DIRETORIO, error: null });

    const r = await campaignImportService.resolveParsed(parse([linha()]));

    expect(r[0].userId).toBe("u1");
    expect(r[0].status).toBe("valid");
    expect(db.state.calls.filter((c: any) => c.op === "insert")).toHaveLength(0);
  });

  it("identificador desconhecido vira linha inválida", async () => {
    db.ler("rpc:admin_profile_directory", { data: DIRETORIO, error: null });

    const r = await campaignImportService.resolveParsed(parse([linha({ sellerIdentifier: "ninguem@x.com" })]));

    expect(r[0].userId).toBeNull();
    expect(r[0].status).toBe("invalid");
    expect(r[0].errorReason).toBeTruthy();
  });
});

describe("campaignImportService.resolveWithDirectory", () => {
  it("devolve as linhas, o diretório e o índice para reprocessar localmente", async () => {
    db.ler("rpc:admin_profile_directory", { data: DIRETORIO, error: null });

    const r = await campaignImportService.resolveWithDirectory(parse([linha()]));

    expect(r.rows[0].userId).toBe("u1");
    expect(r.directory).toEqual(DIRETORIO);
    expect(r.index).toBeDefined();
  });

  it("consulta o diretório uma única vez", async () => {
    db.ler("rpc:admin_profile_directory", { data: DIRETORIO, error: null });

    await campaignImportService.resolveWithDirectory(parse([linha(), linha({ rowNumber: 3 })]));

    expect(db.rpcs("admin_profile_directory")).toHaveLength(1);
  });
});

describe("campaignImportService.createImport", () => {
  it("exige usuário autenticado", async () => {
    db.state.user = null;

    await expect(
      campaignImportService.createImport({ campaignId: "c1", fileName: "x.xlsx", rows: [resolvida()] }),
    ).rejects.toThrow("Nao autenticado");
    expect(db.ops("campaign_result_imports", "insert")).toHaveLength(0);
  });

  it("cria o lote com totais e quantidade de vendedores distintos", async () => {
    db.ler("campaign_result_imports", { data: { id: "imp1" }, error: null });
    db.ler("campaign_result_rows", { data: null, error: null });

    await campaignImportService.createImport({
      campaignId: "c1",
      fileName: "resultado.xlsx",
      rows: [
        resolvida({ amount: 100 }),
        resolvida({ amount: 50, rowNumber: 3 }),
        resolvida({ amount: 999, rowNumber: 4, status: "invalid", userId: null }),
      ],
    });

    const cabecalho = db.ops("campaign_result_imports", "insert")[0].args[0];
    expect(cabecalho).toMatchObject({
      campaign_id: "c1",
      file_name: "resultado.xlsx",
      source: "spreadsheet",
      status: "pending",
      total_rows: 3,
      valid_rows: 2,
      error_rows: 1,
      total_amount: 150,
      created_by: "admin1",
    });
    expect(cabecalho.summary).toEqual({ sellers: 1 });
  });

  it("origem personalizada é respeitada", async () => {
    db.ler("campaign_result_imports", { data: { id: "imp1" }, error: null });
    db.ler("campaign_result_rows", { data: null, error: null });

    await campaignImportService.createImport({
      campaignId: "c1",
      fileName: "x.xlsx",
      rows: [resolvida()],
      source: "csv",
    });

    expect(db.ops("campaign_result_imports", "insert")[0].args[0].source).toBe("csv");
  });

  it("nome do arquivo é truncado em 200 caracteres", async () => {
    db.ler("campaign_result_imports", { data: { id: "imp1" }, error: null });
    db.ler("campaign_result_rows", { data: null, error: null });

    await campaignImportService.createImport({
      campaignId: "c1",
      fileName: "a".repeat(500),
      rows: [resolvida()],
    });

    expect(db.ops("campaign_result_imports", "insert")[0].args[0].file_name).toHaveLength(200);
  });

  it("grava as linhas com status normalizado (nunca 'valid' minúsculo do servidor)", async () => {
    db.ler("campaign_result_imports", { data: { id: "imp1" }, error: null });
    db.ler("campaign_result_rows", { data: null, error: null });

    await campaignImportService.createImport({
      campaignId: "c1",
      fileName: "x.xlsx",
      rows: [resolvida(), resolvida({ rowNumber: 3, status: "invalid", userId: null, errorReason: "não encontrado" })],
    });

    const linhas = db.ops("campaign_result_rows", "insert")[0].args[0];
    expect(linhas.map((l: any) => l.status)).toEqual(["valid", "invalid"]);
    expect(linhas[0]).toMatchObject({ import_id: "imp1", campaign_id: "c1", user_id: "u1" });
    expect(linhas[1].error_reason).toBe("não encontrado");
  });

  it("identificador é truncado em 180 caracteres", async () => {
    db.ler("campaign_result_imports", { data: { id: "imp1" }, error: null });
    db.ler("campaign_result_rows", { data: null, error: null });

    await campaignImportService.createImport({
      campaignId: "c1",
      fileName: "x.xlsx",
      rows: [resolvida({ sellerIdentifier: "z".repeat(300) })],
    });

    expect(db.ops("campaign_result_rows", "insert")[0].args[0][0].seller_identifier).toHaveLength(180);
  });

  it("divide as linhas em blocos de 500", async () => {
    db.ler("campaign_result_imports", { data: { id: "imp1" }, error: null });
    db.ler("campaign_result_rows", { data: null, error: null }, { data: null, error: null });

    const rows = Array.from({ length: 1200 }, (_, i) => resolvida({ rowNumber: i + 2 }));
    const progressos: Array<[number, number]> = [];

    await campaignImportService.createImport({
      campaignId: "c1",
      fileName: "x.xlsx",
      rows,
      onProgress: (enviadas, total) => progressos.push([enviadas, total]),
    });

    const inserts = db.ops("campaign_result_rows", "insert");
    expect(inserts.map((i: any) => i.args[0].length)).toEqual([500, 500, 200]);
    expect(progressos).toEqual([[500, 1200], [1000, 1200], [1200, 1200]]);
  });

  it("devolve o id do lote criado", async () => {
    db.ler("campaign_result_imports", { data: { id: "imp1" }, error: null });
    db.ler("campaign_result_rows", { data: null, error: null });

    await expect(
      campaignImportService.createImport({ campaignId: "c1", fileName: "x.xlsx", rows: [resolvida()] }),
    ).resolves.toBe("imp1");
  });

  it("falha ao criar o lote propaga o erro", async () => {
    db.ler("campaign_result_imports", { data: null, error: new Error("campanha inexistente") });

    await expect(
      campaignImportService.createImport({ campaignId: "c1", fileName: "x.xlsx", rows: [resolvida()] }),
    ).rejects.toThrow("campanha inexistente");
  });

  it("sem id de retorno lança erro claro", async () => {
    db.ler("campaign_result_imports", { data: null, error: null });

    await expect(
      campaignImportService.createImport({ campaignId: "c1", fileName: "x.xlsx", rows: [resolvida()] }),
    ).rejects.toThrow("Falha ao criar o lote de importacao");
  });

  it("falha ao gravar linhas marca o lote como falho com a mensagem", async () => {
    db.ler("campaign_result_imports", { data: { id: "imp1" }, error: null }, { data: null, error: null });
    db.ler("campaign_result_rows", { data: null, error: new Error("payload muito grande") });

    await expect(
      campaignImportService.createImport({ campaignId: "c1", fileName: "x.xlsx", rows: [resolvida()] }),
    ).rejects.toThrow("payload muito grande");

    const patch = db.ops("campaign_result_imports", "update")[0].args[0];
    expect(patch).toEqual({ status: "failed", error_message: "payload muito grande" });
    expect(db.ops("campaign_result_imports", "eq")[0].args).toEqual(["id", "imp1"]);
  });

  it("erro sem mensagem na gravação usa texto padrão", async () => {
    db.ler("campaign_result_imports", { data: { id: "imp1" }, error: null }, { data: null, error: null });
    db.ler("campaign_result_rows", { data: null, error: "falha crua" });

    await expect(
      campaignImportService.createImport({ campaignId: "c1", fileName: "x.xlsx", rows: [resolvida()] }),
    ).rejects.toBe("falha crua");

    expect(db.ops("campaign_result_imports", "update")[0].args[0].error_message).toBe("erro desconhecido");
  });

  it("lote só com linhas inválidas fica com total zero", async () => {
    db.ler("campaign_result_imports", { data: { id: "imp1" }, error: null });
    db.ler("campaign_result_rows", { data: null, error: null });

    await campaignImportService.createImport({
      campaignId: "c1",
      fileName: "x.xlsx",
      rows: [resolvida({ status: "invalid", userId: null })],
    });

    const cabecalho = db.ops("campaign_result_imports", "insert")[0].args[0];
    expect(cabecalho).toMatchObject({ valid_rows: 0, error_rows: 1, total_amount: 0 });
    expect(cabecalho.summary).toEqual({ sellers: 0 });
  });
});

describe("campaignImportService.applyImport", () => {
  it("aplica via RPC e devolve o resultado", async () => {
    db.ler("rpc:apply_campaign_import", { data: { applied: 8, skipped: 2, total_amount: 1500 }, error: null });

    await expect(campaignImportService.applyImport("imp1")).resolves.toEqual({
      applied: 8,
      skipped: 2,
      total_amount: 1500,
    });
    expect(db.rpcs("apply_campaign_import")[0].args[1]).toEqual({ _import_id: "imp1" });
  });

  it("erro da RPC é propagado", async () => {
    const erro = new Error("lote já aplicado");
    db.ler("rpc:apply_campaign_import", { data: null, error: erro });

    await expect(campaignImportService.applyImport("imp1")).rejects.toBe(erro);
  });
});

describe("campaignImportService.revertImport", () => {
  it("reverte via RPC", async () => {
    db.ler("rpc:revert_campaign_import", { data: { reverted: 8 }, error: null });

    await expect(campaignImportService.revertImport("imp1")).resolves.toEqual({ reverted: 8 });
    expect(db.rpcs("revert_campaign_import")[0].args[1]).toEqual({ _import_id: "imp1" });
  });

  it("erro da RPC é propagado", async () => {
    const erro = new Error("lote não aplicado");
    db.ler("rpc:revert_campaign_import", { data: null, error: erro });

    await expect(campaignImportService.revertImport("imp1")).rejects.toBe(erro);
  });
});

describe("campaignImportService.listImports", () => {
  it("ordena do mais recente e limita a 50", async () => {
    db.ler("campaign_result_imports", { data: [{ id: "imp1" }], error: null });

    const r = await campaignImportService.listImports("c1");

    expect(r).toEqual([{ id: "imp1" }]);
    expect(db.ops("campaign_result_imports", "eq")[0].args).toEqual(["campaign_id", "c1"]);
    expect(db.ops("campaign_result_imports", "order")[0].args).toEqual(["created_at", { ascending: false }]);
    expect(db.ops("campaign_result_imports", "limit")[0].args).toEqual([50]);
  });

  it("erro não quebra a tela: registra no log e devolve lista vazia", async () => {
    db.ler("campaign_result_imports", { data: null, error: new Error("sem rede") });

    await expect(campaignImportService.listImports("c1")).resolves.toEqual([]);
    expect(espiao.apiError).toHaveBeenCalledWith("list campaign_result_imports", expect.any(Error), "campaignImportService");
  });
});

describe("campaignImportService.listRows", () => {
  it("lista linhas por número crescente", async () => {
    db.ler("campaign_result_rows", { data: [{ id: "r1" }], error: null });

    const r = await campaignImportService.listRows("imp1");

    expect(r).toEqual([{ id: "r1" }]);
    expect(db.ops("campaign_result_rows", "eq")[0].args).toEqual(["import_id", "imp1"]);
    expect(db.ops("campaign_result_rows", "order")[0].args).toEqual(["row_number", { ascending: true }]);
    expect(db.ops("campaign_result_rows", "limit")[0].args).toEqual([500]);
    expect(db.ops("campaign_result_rows", "neq")).toHaveLength(0);
  });

  it("só erros exclui linhas aplicadas", async () => {
    db.ler("campaign_result_rows", { data: [], error: null });

    await campaignImportService.listRows("imp1", true);

    expect(db.ops("campaign_result_rows", "neq")[0].args).toEqual(["status", "applied"]);
  });

  it("erro é propagado (a tela precisa saber)", async () => {
    const erro = new Error("timeout");
    db.ler("campaign_result_rows", { data: null, error: erro });

    await expect(campaignImportService.listRows("imp1")).rejects.toBe(erro);
  });
});

describe("campaignImportService.aggregateAppliedByUser", () => {
  it("soma por colaborador e ordena por valor total", async () => {
    db.ler("campaign_result_rows", {
      data: [
        { user_id: "u1", amount: 100, reference_date: "2026-12-01" },
        { user_id: "u2", amount: 300, reference_date: "2026-12-02" },
        { user_id: "u1", amount: 50, reference_date: "2026-12-05" },
      ],
      error: null,
    });

    const r = await campaignImportService.aggregateAppliedByUser("c1");

    expect(r).toEqual([
      { user_id: "u2", amount: 300, entries: 1, last_reference_date: "2026-12-02" },
      { user_id: "u1", amount: 150, entries: 2, last_reference_date: "2026-12-05" },
    ]);
  });

  it("mantém a data de referência mais recente", async () => {
    db.ler("campaign_result_rows", {
      data: [
        { user_id: "u1", amount: 10, reference_date: "2026-12-20" },
        { user_id: "u1", amount: 10, reference_date: "2026-12-01" },
        { user_id: "u1", amount: 10, reference_date: null },
      ],
      error: null,
    });

    const [r] = await campaignImportService.aggregateAppliedByUser("c1");

    expect(r.last_reference_date).toBe("2026-12-20");
  });

  it("ignora linhas sem colaborador", async () => {
    db.ler("campaign_result_rows", {
      data: [
        { user_id: null, amount: 100, reference_date: null },
        { user_id: "u1", amount: 20, reference_date: null },
      ],
      error: null,
    });

    const r = await campaignImportService.aggregateAppliedByUser("c1");

    expect(r).toHaveLength(1);
    expect(r[0].user_id).toBe("u1");
  });

  it("valor em texto é convertido; valor inválido soma zero", async () => {
    db.ler("campaign_result_rows", {
      data: [
        { user_id: "u1", amount: "120.50", reference_date: null },
        { user_id: "u1", amount: "abc", reference_date: null },
        { user_id: "u1", amount: null, reference_date: null },
      ],
      error: null,
    });

    const [r] = await campaignImportService.aggregateAppliedByUser("c1");

    expect(r.amount).toBe(120.5);
    expect(r.entries).toBe(3);
  });

  it("só considera linhas aplicadas da campanha pedida", async () => {
    db.ler("campaign_result_rows", { data: [], error: null });

    await campaignImportService.aggregateAppliedByUser("c1");

    const eqs = db.ops("campaign_result_rows", "eq").map((c: any) => c.args);
    expect(eqs).toContainEqual(["campaign_id", "c1"]);
    expect(eqs).toContainEqual(["status", "applied"]);
  });

  it("pagina até uma página incompleta", async () => {
    const paginaCheia = Array.from({ length: 1000 }, () => ({ user_id: "u1", amount: 1, reference_date: null }));
    db.ler(
      "campaign_result_rows",
      { data: paginaCheia, error: null },
      { data: [{ user_id: "u1", amount: 5, reference_date: null }], error: null },
    );

    const [r] = await campaignImportService.aggregateAppliedByUser("c1");

    expect(r.amount).toBe(1005);
    expect(r.entries).toBe(1001);
    expect(db.ops("campaign_result_rows", "range")).toHaveLength(2);
  });

  it("primeira página já incompleta para na primeira consulta", async () => {
    db.ler("campaign_result_rows", { data: [{ user_id: "u1", amount: 7, reference_date: null }], error: null });

    await campaignImportService.aggregateAppliedByUser("c1");

    expect(db.ops("campaign_result_rows", "range")).toHaveLength(1);
  });

  it("erro não quebra a tela: registra no log e devolve lista vazia", async () => {
    db.ler("campaign_result_rows", { data: null, error: new Error("estourou") });

    await expect(campaignImportService.aggregateAppliedByUser("c1")).resolves.toEqual([]);
    expect(espiao.apiError).toHaveBeenCalledWith(
      "aggregate campaign_result_rows",
      expect.any(Error),
      "campaignImportService",
    );
  });

  it("sem linhas devolve lista vazia", async () => {
    db.ler("campaign_result_rows", { data: [], error: null });

    await expect(campaignImportService.aggregateAppliedByUser("c1")).resolves.toEqual([]);
  });
});
