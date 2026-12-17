import { beforeEach, describe, expect, it, vi } from "vitest";

type Res = { data?: unknown; error?: unknown };

const st = vi.hoisted(() => ({
  upload: vi.fn(async (..._a: unknown[]) => ({ error: null })),
  remove: vi.fn(async (..._a: unknown[]) => ({ data: null, error: null })),
  insertResult: { data: null, error: null } as Res,
  user: { id: "u1" } as { id: string } | null,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: st.user }, error: null }) },
    storage: { from: () => ({ upload: st.upload, remove: st.remove }) },
    from: () => ({
      insert: () => ({
        select: () => ({
          maybeSingle: async () => ({ data: st.insertResult.data, error: st.insertResult.error ?? null }),
        }),
      }),
    }),
  },
}));
vi.mock("@/lib/requestId", () => ({ invokeEdgeSafe: vi.fn() }));

const { aiCourseBuilderService } = await import("@/services/aiCourseBuilderService");

const arquivo = new File(["conteudo"], "briefing final.pdf", { type: "application/pdf" });

describe("aiCourseBuilderService.uploadAndCreateJob", () => {
  beforeEach(() => {
    st.upload.mockClear();
    st.remove.mockClear();
    st.user = { id: "u1" };
    st.insertResult = { data: null, error: null };
  });

  it("grava o arquivo em caminho seguro e devolve o job", async () => {
    st.insertResult = { data: { id: "j1", status: "pending" }, error: null };

    const job = await aiCourseBuilderService.uploadAndCreateJob(arquivo, "foco em vendas");

    expect(st.upload).toHaveBeenCalledOnce();
    const caminho = st.upload.mock.calls[0][0] as string;
    expect(caminho.startsWith("u1/")).toBe(true);
    expect(caminho.endsWith("-briefing_final.pdf")).toBe(true);
    expect(st.remove).not.toHaveBeenCalled();
    expect(job).toMatchObject({ id: "j1" });
  });

  it("apaga o arquivo do bucket quando a criação do job falha", async () => {
    st.insertResult = { data: null, error: { message: "rls" } };

    await expect(aiCourseBuilderService.uploadAndCreateJob(arquivo, null)).rejects.toThrow("rls");
    expect(st.remove).toHaveBeenCalledOnce();
    expect(st.remove.mock.calls[0][0]).toEqual([st.upload.mock.calls[0][0]]);
  });

  it("propaga o erro do job mesmo se a limpeza do bucket falhar", async () => {
    st.insertResult = { data: null, error: { message: "rls" } };
    st.remove.mockRejectedValueOnce(new Error("storage fora"));

    await expect(aiCourseBuilderService.uploadAndCreateJob(arquivo, null)).rejects.toThrow("rls");
  });

  it("não faz upload sem sessão", async () => {
    st.user = null;

    await expect(aiCourseBuilderService.uploadAndCreateJob(arquivo, null)).rejects.toThrow("Sessão expirada");
    expect(st.upload).not.toHaveBeenCalled();
  });
});