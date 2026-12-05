import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const estado = vi.hoisted(() => ({ usuario: { id: "u1", email: "gestor@exemplo.com" } }));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: estado.usuario }),
}));

vi.mock("@/hooks/useTwoFactor", () => ({
  useTwoFactor: () => ({ isEnabled: false, verifyToken: vi.fn() }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signInWithPassword: vi.fn().mockResolvedValue({ error: null }) } },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn() } }));

import { renderHook, act } from "@testing-library/react";
import type { ReactNode } from "react";
import { ReauthProvider, useReauth, JANELA_REAUTH_MS } from "@/components/security/ReauthProvider";

const comProvider = ({ children }: { children: ReactNode }) => <ReauthProvider>{children}</ReauthProvider>;

describe("reauth das ações sensíveis (etapa 160)", () => {
  beforeEach(() => window.sessionStorage.clear());
  afterEach(() => window.sessionStorage.clear());

  it("sem provider montado a ação não fica sem saída", () => {
    const { result } = renderHook(() => useReauth());
    const acao = vi.fn();
    act(() => result.current.requireReauth("desativar o 2FA", acao));
    expect(acao).toHaveBeenCalledTimes(1);
  });

  it("primeira vez pede senha (não executa a ação ainda)", () => {
    const { result } = renderHook(() => useReauth(), { wrapper: comProvider });
    const acao = vi.fn();
    act(() => result.current.requireReauth("excluir a quest", acao));
    expect(acao).not.toHaveBeenCalled();
  });

  it("dentro da janela de 5 minutos do mesmo tipo de ação não pede senha de novo", () => {
    window.sessionStorage.setItem("reauth:excluir a quest", String(Date.now() - 1000));
    const { result } = renderHook(() => useReauth(), { wrapper: comProvider });
    const acao = vi.fn();
    act(() => result.current.requireReauth("excluir a quest", acao));
    expect(acao).toHaveBeenCalledTimes(1);
  });

  it("confirmar uma ação não libera outra ação diferente", () => {
    window.sessionStorage.setItem("reauth:desativar a verificação em duas etapas", String(Date.now()));
    const { result } = renderHook(() => useReauth(), { wrapper: comProvider });
    const acao = vi.fn();
    act(() => result.current.requireReauth("excluir uma liga", acao));
    expect(acao).not.toHaveBeenCalled();
  });

  it("janela expirada volta a pedir senha", () => {
    window.sessionStorage.setItem("reauth:excluir a quest", String(Date.now() - JANELA_REAUTH_MS - 1000));
    const { result } = renderHook(() => useReauth(), { wrapper: comProvider });
    const acao = vi.fn();
    act(() => result.current.requireReauth("excluir a quest", acao));
    expect(acao).not.toHaveBeenCalled();
  });

  it("o app monta o ReauthProvider acima das telas", () => {
    const fonte = readFileSync(join(process.cwd(), "src", "components", "Providers.tsx"), "utf8");
    expect(fonte).toContain("<ReauthProvider>");
    const abertura = fonte.indexOf("<ReauthProvider>");
    const fechamento = fonte.indexOf("</ReauthProvider>");
    const filhos = fonte.indexOf("            {children}", abertura);
    expect(abertura).toBeGreaterThan(-1);
    expect(filhos).toBeGreaterThan(abertura);
    expect(filhos).toBeLessThan(fechamento);
  });

  it("desativar o 2FA pede senha antes de desligar", () => {
    const fonte = readFileSync(
      join(process.cwd(), "src", "components", "auth", "TwoFactorSetup.tsx"),
      "utf8",
    );
    expect(fonte).toContain("useReauth()");
    expect(fonte).toMatch(/requireReauth\("desativar a verificação em duas etapas", \(\) => disable\(\)\)/);
  });

  it("nenhuma tela de src chama confirm() nativo do navegador", () => {
    const arquivos = (dir: string, out: string[] = []): string[] => {
      for (const nome of readdirSync(dir)) {
        const p = join(dir, nome);
        if (statSync(p).isDirectory()) arquivos(p, out);
        else if (/\.(ts|tsx)$/.test(nome) && !/\.test\.(ts|tsx)$/.test(nome)) out.push(p);
      }
      return out;
    };
    const infratores = arquivos(join(process.cwd(), "src"))
      .filter((p) => !p.includes(join("components", "ConfirmDialog.tsx")) && !p.includes(join("components", "ConfirmAction.tsx")))
      .filter((p) => /(^|[^.\w])confirm\(/.test(readFileSync(p, "utf8")));
    expect(infratores).toEqual([]);
  });
});
