/**
 * Etapa 86: quando a tela já mostra o próprio toast, o aviso global de mutation
 * precisa se calar — senão a mesma falha aparece duas vezes.
 */
import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { mensagemDeErroDeMutation } from "@/lib/erroDeMutation";
import { useCreateDepartment, useDeleteDepartment, useUpdateDepartment } from "@/hooks/useDepartments";
import { useUpdateProfile } from "@/hooks/useProfiles";

const falha = vi.hoisted(() => vi.fn(async () => { throw new Error("falhou"); }));
vi.mock("@/services/departmentsService", () => ({
  departmentsService: { create: falha, update: falha, delete: falha },
}));
vi.mock("@/services/profilesService", () => ({ profilesService: { update: falha } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useSoundEffects", () => ({ useSoundEffects: () => ({}) }));
vi.mock("@/contexts/AchievementNotificationContext", () => ({ useAchievementNotification: () => ({}) }));

async function avisosGlobais(hook: () => { mutateAsync: (v: never) => Promise<unknown> }, variaveis: unknown) {
  const avisos: string[] = [];
  const client = new QueryClient({
    mutationCache: new MutationCache({
      onError: (erro, _v, _c, mutation) => {
        const mensagem = mensagemDeErroDeMutation(erro, mutation);
        if (mensagem) avisos.push(mensagem);
      },
    }),
  });
  const { result } = renderHook(hook, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  await expect(result.current.mutateAsync(variaveis as never)).rejects.toThrow("falhou");
  return avisos;
}

describe("mutations tratadas pelo chamador não duplicam o aviso", () => {
  it.each([
    ["criar departamento", useCreateDepartment, { name: "X" }],
    ["editar departamento", useUpdateDepartment, { id: "d1", updates: {} }],
    ["excluir departamento", useDeleteDepartment, "d1"],
    ["editar nome no perfil", useUpdateProfile, { id: "u1", updates: {} }],
  ])("%s", async (_nome, hook, variaveis) => {
    expect(await avisosGlobais(hook as never, variaveis)).toEqual([]);
  });
});
