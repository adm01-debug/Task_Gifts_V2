// Etapa 28: 401 de edge tenta um refresh e reexecuta; se a sessão morreu, sai
// deste aparelho (o ProtectedRoute leva para /auth?redirect=).
import { beforeEach, describe, expect, it, vi } from "vitest";

const sb = vi.hoisted(() => ({
  invoke: vi.fn(),
  getSession: vi.fn(),
  refreshSession: vi.fn(),
  signOut: vi.fn(),
  getUser: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: sb.invoke },
    auth: {
      getSession: sb.getSession,
      refreshSession: sb.refreshSession,
      signOut: sb.signOut,
      getUser: sb.getUser,
    },
  },
}));
vi.mock("@/lib/edgeAvailability", () => ({
  isFunctionDeployed: () => true,
  isEdgeAvailable: () => true,
  isEdgeSkillsDisabled: () => false,
  markEdgeUnavailable: vi.fn(),
}));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

import { invokeEdgeSafe } from "@/lib/requestId";
import { erroDeSessao } from "@/lib/sessaoExpirada";

const recusa = (corpo: Record<string, unknown> = { msg: "Invalid JWT" }) => ({
  data: null,
  error: { context: new Response(JSON.stringify(corpo), { status: 401 }) },
});

beforeEach(() => {
  vi.clearAllMocks();
  sb.getSession.mockResolvedValue({ data: { session: { access_token: "velho" } } });
  sb.refreshSession.mockResolvedValue({ error: null });
  sb.signOut.mockResolvedValue({ error: null });
  sb.getUser.mockResolvedValue({ error: { name: "AuthApiError", status: 403 } });
});

describe("401 de edge function", () => {
  it("renova o token e reexecuta uma vez", async () => {
    sb.invoke.mockResolvedValueOnce(recusa()).mockResolvedValueOnce({ data: { ok: true }, error: null });

    const resultado = await invokeEdgeSafe("admin-alerts");

    expect(resultado).toMatchObject({ data: { ok: true }, error: null, attempts: 2 });
    expect(sb.refreshSession).toHaveBeenCalledTimes(1);
    expect(sb.signOut).not.toHaveBeenCalled();
  });

  it("401 persistente encerra só a sessão deste aparelho", async () => {
    sb.invoke.mockImplementation(async () => recusa());

    const resultado = await invokeEdgeSafe("admin-alerts");

    expect(resultado.error?.kind).toBe("unauthorized");
    expect(sb.invoke).toHaveBeenCalledTimes(2);
    expect(sb.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it.each([
    ["sessão viva", { error: null }],
    ["Auth fora do ar", { error: { name: "AuthRetryableFetchError", status: 503 } }],
  ])("401 persistente com %s não desloga (senão login vira laço)", async (_caso, resposta) => {
    sb.invoke.mockImplementation(async () => recusa());
    sb.getUser.mockResolvedValue(resposta);

    const resultado = await invokeEdgeSafe("verify-ip");

    expect(resultado.error?.kind).toBe("unauthorized");
    expect(sb.invoke).toHaveBeenCalledTimes(2);
    expect(sb.signOut).not.toHaveBeenCalled();
  });

  it("refresh recusado encerra a sessão sem reexecutar", async () => {
    sb.invoke.mockImplementation(async () => recusa());
    sb.refreshSession.mockResolvedValue({ error: { name: "AuthApiError" } });

    await invokeEdgeSafe("admin-alerts");

    expect(sb.invoke).toHaveBeenCalledTimes(1);
    expect(sb.signOut).toHaveBeenCalledTimes(1);
  });

  it("falha de rede no refresh não desloga", async () => {
    sb.invoke.mockImplementation(async () => recusa());
    sb.refreshSession.mockResolvedValue({ error: { name: "AuthRetryableFetchError" } });

    await invokeEdgeSafe("admin-alerts");

    expect(sb.refreshSession).toHaveBeenCalledTimes(1);
    expect(sb.signOut).not.toHaveBeenCalled();
  });

  it("sem sessão (verify-ip, passkey) não mexe", async () => {
    sb.getSession.mockResolvedValue({ data: { session: null } });
    sb.invoke.mockImplementation(async () => recusa());

    await invokeEdgeSafe("verify-ip");

    expect(sb.invoke).toHaveBeenCalledTimes(1);
    expect(sb.refreshSession).not.toHaveBeenCalled();
    expect(sb.signOut).not.toHaveBeenCalled();
  });

  it("401 com código do próprio handler não é sessão vencida", async () => {
    sb.invoke.mockImplementation(async () => recusa({ error: "challenge_invalido" }));

    await invokeEdgeSafe("passkey-auth");

    expect(sb.invoke).toHaveBeenCalledTimes(1);
    expect(sb.refreshSession).not.toHaveBeenCalled();
  });

  it("reconhece o erro de sessão do PostgREST e ignora RLS", () => {
    expect(erroDeSessao({ code: "PGRST301" })).toBe(true);
    expect(erroDeSessao({ code: "PGRST303", message: "JWT expired" })).toBe(true);
    expect(erroDeSessao({ status: 401 })).toBe(true);
    expect(erroDeSessao({ code: "42501", message: "permission denied" })).toBe(false);
    expect(erroDeSessao(null)).toBe(false);
  });
});
