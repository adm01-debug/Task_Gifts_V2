// Etapa 32: status do fetch do coach vira a mensagem canônica das edge functions.
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" }, session: null }) }));
vi.mock("@/hooks/useProfiles", () => ({ useCurrentProfile: () => ({ data: null }) }));
vi.mock("@/hooks/useCompetencies", () => ({ useCompetencies: () => ({ data: [] }) }));
vi.mock("@/hooks/useTrails", () => ({
  usePublishedTrails: () => ({ data: [] }),
  useUserEnrollments: () => ({ data: [] }),
}));
vi.mock("@/services/aiCoachService", () => ({ aiCoachService: { getMessages: async () => [] } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn(), warn: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "t" } } }) } },
}));
vi.mock("@/lib/edgeAvailability", () => ({
  isFunctionDeployed: () => true,
  isEdgeSkillsDisabled: () => false,
  isEdgeAvailable: () => true,
  markEdgeAvailable: vi.fn(),
  markEdgeUnavailable: vi.fn(),
}));

import { useAICoach } from "@/hooks/useAICoach";

afterEach(() => vi.unstubAllGlobals());

describe("erro do AI coach", () => {
  it.each([
    [401, { code: 401, message: "Invalid JWT" }, "Sessão expirada. Entre novamente para continuar."],
    [429, { error: "rate_limited", retryAfter: 30 }, "Muitas solicitações seguidas. Tente novamente em 30 segundos."],
    [402, {}, "Créditos de IA insuficientes no momento. Fale com um administrador."],
  ])("status %i", async (status, corpo, mensagem) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(corpo), { status })));
    const { result } = renderHook(() => useAICoach());

    await act(async () => {
      await result.current.sendMessage("oi");
    });

    expect(result.current.error).toBe(mensagem);
  });
});
