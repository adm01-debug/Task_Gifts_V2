import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fonte = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf-8");

describe("Chunk de entrada não puxa o dashboard (etapa 124)", () => {
  const app = fonte("src/App.tsx");

  it("a home é carregada sob demanda, com o mesmo loader das outras rotas", () => {
    expect(app).toContain('const Index = lazyComCarregador("Index");');
    expect(app).not.toMatch(/^import Index from/m);
  });

  it("o login continua estático: é a primeira tela de quem não tem sessão", () => {
    // Tornar Auth lazy só acrescentaria uma ida ao servidor antes do formulário.
    expect(app).toMatch(/^import Auth from "\.\/pages\/Auth";/m);
    expect(app).not.toContain('lazyComCarregador("Auth")');
  });
});

describe("Heatmap só consulta quando aparece na tela (etapa 126, fase 1)", () => {
  const coluna = fonte("src/components/dashboard/DashboardRightColumn.tsx");
  const widget = fonte("src/components/dashboard/ActivityHeatmapWidget.tsx");
  const heatmap = fonte("src/components/ActivityHeatmap.tsx");

  it("o hook do heatmap mora no widget adiado, não no topo da coluna", () => {
    expect(coluna).not.toContain("useActivityHeatmapData()");
    expect(coluna).toContain("<ActivityHeatmapWidget />");
    expect(widget).toContain("useActivityHeatmapData()");
  });

  it("o corte de 1000 linhas do PostgREST fica com os dias mais recentes", () => {
    expect(heatmap).toContain('.order("created_at", { ascending: false })');
  });
});
