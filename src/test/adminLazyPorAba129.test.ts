import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const painel = readFileSync(resolve(__dirname, "../pages/AdminPanel.tsx"), "utf-8");
const servico = readFileSync(
  resolve(__dirname, "../services/adminContadoresService.ts"),
  "utf-8",
);

describe("etapa 129 — painel admin sob demanda", () => {
  it("carrega cada gerenciador de aba por lazy, sem import estatico", () => {
    expect(painel).not.toMatch(/import \{ UsersManager \}/);
    expect(painel).not.toMatch(/import \{ NineBoxMatrix \}/);
    expect(painel).not.toMatch(/import \{ RBACDashboard \}/);
    expect(painel.match(/lazy\(\(\) => import\(/g) ?? []).toHaveLength(23);
  });

  it("envolve cada aba em Suspense com fallback acessivel", () => {
    expect(painel.match(/<Suspense fallback=\{<AbaCarregando \/>\}/g) ?? []).toHaveLength(23);
    expect(painel).toMatch(/role="status"/);
    expect(painel).toMatch(/aria-live="polite"/);
  });

  it("conta os itens com head/count em vez de baixar as cinco listas", () => {
    expect(painel).not.toMatch(/useProfiles\(/);
    expect(painel).not.toMatch(/useAdminRewards\(/);
    expect(painel).toMatch(/useContadoresAdmin\(\{ enabled: activeTab === "overview" \}\)/);
    expect(servico.match(/\{ count: "exact", head: true \}/g) ?? []).toHaveLength(5);
    expect(servico).toMatch(/\.eq\("status", "published"\)/);
  });

  it("a aba economia e aceita na URL do painel", () => {
    expect(painel).toMatch(/"economy",/);
  });
});
