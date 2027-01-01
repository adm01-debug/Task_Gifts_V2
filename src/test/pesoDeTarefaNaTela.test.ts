import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * E456: a regra já estava no banco (20261302120000) e nenhuma tela a usava.
 * Este teste guarda a ligação ponta a ponta: rota, chunk, menu, App e as quatro
 * funções de banco que a tela precisa chamar.
 */

const raiz = join(__dirname, '..', '..');
const ler = (...partes: string[]) => readFileSync(join(raiz, ...partes), "utf8");

describe("peso de tarefa na tela (E456)", () => {
  it("a rota está registrada no manifesto, no chunk e no App", () => {
    expect(ler("src/lib/routes.ts")).toContain('"/admin/pesos-de-tarefa"');
    expect(ler("src/lib/routeChunks.ts")).toContain('"/admin/pesos-de-tarefa": () => import("../pages/PesosDeTarefa")');
    expect(ler("src/App.tsx")).toContain('<Route path="/admin/pesos-de-tarefa"');
    expect(ler("src/App.tsx")).toContain('lazyComCarregador("PesosDeTarefa")');
  });

  it("a tela aparece no menu lateral, não só por URL", () => {
    expect(ler("src/components/sidebar/menus.tsx")).toContain('path: "/admin/pesos-de-tarefa"');
  });

  it("o papel da rota é o mesmo do menu", () => {
    expect(ler("src/lib/routes.ts")).toMatch(
      /"\/admin\/pesos-de-tarefa": \{[^}]*minRole: "manager"/,
    );
    expect(ler("src/App.tsx")).toMatch(/path="\/admin\/pesos-de-tarefa" element=\{<RotaProtegida role="manager">/);
  });

  it("o serviço chama as quatro funções e nenhuma delas falta no banco", () => {
    const servico = ler("src/services/pesoDeTarefaService.ts");
    const migration = ler("supabase/migrations/20261302120000_peso_de_tarefa_e_natureza_do_atraso.sql");
    for (const funcao of [
      "listar_pesos_tarefa",
      "cadastrar_peso_tarefa",
      "atrasos_a_classificar",
      "classificar_atraso_da_tarefa",
      "simular_atraso_da_tarefa",
    ]) {
      expect(servico).toContain(`rpc("${funcao}"`);
      expect(migration).toContain(`FUNCTION public.${funcao}(`);
    }
  });

  it("a tela diz que a perda é simulação, nunca desconto de salário", () => {
    const tela = ler("src/pages/PesosDeTarefa.tsx");
    expect(tela).toContain("simulação");
    expect(tela).toContain("nunca desconto em salário");
  });

  it("a tela mostra o código, o cargo e o dano típico vindos de listar_pesos_tarefa", () => {
    const tela = ler("src/pages/PesosDeTarefa.tsx");
    const servico = ler("src/services/pesoDeTarefaService.ts");
    for (const campo of ["codigo", "cargo", "dano_tipico", "causa_externa"]) {
      expect(servico).toContain(`  ${campo}?:`);
      expect(tela).toContain(`{p.${campo}`);
    }
  });

  it("a tela trata carregando, erro e vazio", () => {
    const tela = ler("src/pages/PesosDeTarefa.tsx");
    expect(tela).toContain("isLoading");
    expect(tela).toContain("<ErrorState");
    expect(tela).toContain("<EmptyState");
  });
});