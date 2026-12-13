import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * `profiles.last_access_at` era lida por três telas (painel do gestor, minhas
 * estatísticas, card de colaborador) e por nenhuma camada escrita — 0 de 8
 * perfis preenchidos em produção. A data agora vem do servidor.
 */
const raiz = resolve(__dirname, "../..");
const ler = (p: string) => readFileSync(resolve(raiz, p), "utf8");
const migracao = () =>
  ler("supabase/migrations/20261266000000_ultimo_acesso_registrado.sql");

describe("registrar_meu_acesso", () => {
  it("grava a data do servidor, não a do aparelho", () => {
    const sql = migracao();
    expect(sql).toMatch(/SET last_access_at = now\(\)/);
    expect(sql).not.toMatch(/last_access_at\s*=\s*p_/);
  });

  it("só regrava depois de 5 minutos", () => {
    expect(migracao()).toMatch(/last_access_at < now\(\) - INTERVAL '5 minutes'/);
  });

  it("não executa para anônimo e é SECURITY DEFINER com search_path fixo", () => {
    const sql = migracao();
    expect(sql).toMatch(/SECURITY DEFINER/);
    expect(sql).toMatch(/SET search_path = public/);
    expect(sql).toMatch(/REVOKE EXECUTE ON FUNCTION public\.registrar_meu_acesso\(\) FROM PUBLIC, anon/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.registrar_meu_acesso\(\) TO authenticated/);
  });

  it("backfill usa o último login real de auth.users", () => {
    expect(migracao()).toMatch(/SET last_access_at = u\.last_sign_in_at/);
  });

  it("o app chama a RPC uma vez por sessão", () => {
    const hook = ler("src/hooks/useAuth.tsx");
    expect(hook).toMatch(/supabase\.rpc\("registrar_meu_acesso"\)/);
    expect(hook).toMatch(/if \(acessoRegistrado\.current\) return;/);
    // Uma no boot (getSession) e uma na troca de sessão (onAuthStateChange).
    expect(hook.match(/registrarAcesso\(\)/g)?.length).toBeGreaterThanOrEqual(2);
  });
});
