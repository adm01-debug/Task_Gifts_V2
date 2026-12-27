/**
 * Etapa 36: UPDATE que não atinge linha (registro removido ou RLS) precisa
 * dizer isso, em vez do PGRST116 do `.single()`.
 */
import { describe, expect, it, vi } from "vitest";
import { announcementsService } from "@/services/announcementsService";
import { demographicsService } from "@/services/demographicsService";
import { feedbackService } from "@/services/feedbackService";
import { rbacService } from "@/services/rbacService";

vi.mock("@/integrations/supabase/client", () => {
  // PostgREST com zero linhas: `.single()` devolve erro, `.maybeSingle()` devolve nada.
  const consulta: Record<string, unknown> = {
    single: async () => ({ data: null, error: { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" } }),
    maybeSingle: async () => ({ data: null, error: null }),
  };
  for (const op of ["update", "eq", "select"]) consulta[op] = () => consulta;
  return { supabase: { from: () => consulta } };
});

describe("update sem linha afetada", () => {
  it.each([
    ["ciclo de feedback", () => feedbackService.updateCycle("x", { name: "n" }), "Ciclo não encontrado ou sem permissão para alterar."],
    ["permissão", () => rbacService.updatePermission("x", {}), "Permissão não encontrada ou sem permissão para alterar."],
    ["papel", () => rbacService.updateRole("x", {}), "Papel não encontrado ou sem permissão para alterar."],
    ["comunicado", () => announcementsService.updateAnnouncement("x", {}), "Comunicado não encontrado ou sem permissão para alterar."],
    ["atributo", () => demographicsService.updateAttribute("x", {}), "Atributo não encontrado ou sem permissão para alterar."],
  ])("%s", async (_nome, atualizar, mensagem) => {
    await expect(atualizar()).rejects.toThrow(mensagem);
  });
});
