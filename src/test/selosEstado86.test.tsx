import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { Badge } from "@/components/ui/badge";

/**
 * E086 do PLANO-150: selo de estado usa a variante do Badge em vez de escrever
 * a cor na mão. O que se garante aqui é a identidade visual entre telas, não
 * uma classe específica por arquivo.
 */

const RAIZ = path.resolve(__dirname, "..", "..");

function ler(rel: string) {
  return fs.readFileSync(path.join(RAIZ, rel), "utf8");
}

describe("E086 selos de estado", () => {
  it("nenhum Badge sem variante pinta o proprio fundo de estado", () => {
    const ofensores: string[] = [];
    const varrer = (dir: string) => {
      for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
        const completo = path.join(dir, entrada.name);
        if (entrada.isDirectory()) {
          varrer(completo);
          continue;
        }
        if (!/\.tsx?$/.test(entrada.name) || /\.test\./.test(entrada.name)) continue;
        const texto = fs.readFileSync(completo, "utf8");
        const re = /<Badge(?![^>]*variant=)[^>]*className="[^"]*bg-(success|warning|destructive)\/(10|15|20)/g;
        if (re.test(texto)) ofensores.push(path.relative(RAIZ, completo));
      }
    };
    varrer(path.join(RAIZ, "src"));
    expect(ofensores).toEqual([]);
  });

  it("a variante define fundo, borda e texto — nao a tela", () => {
    const { container } = render(
      <>
        <Badge variant="success">Concluída</Badge>
        <Badge variant="warning">Com atraso</Badge>
        <Badge variant="danger">Cancelada</Badge>
        <Badge variant="neutral">Pendente</Badge>
      </>,
    );
    const [ok, atraso, cancelada, pendente] = Array.from(container.children) as HTMLElement[];
    for (const selo of [ok, atraso, cancelada, pendente]) {
      expect(selo.className).toMatch(/\bborder\b/);
      expect(selo.className).toMatch(/\bbg-/);
      expect(selo.className).toMatch(/\btext-/);
    }
    expect(ok.className).toContain("text-success");
    expect(atraso.className).toContain("text-warning-strong");
    expect(cancelada.className).toContain("text-destructive");
    expect(pendente.className).toContain("text-muted-foreground");
  });

  it("os mapas de status das tarefas entregam variante, nao classe", () => {
    for (const rel of [
      "src/pages/MinhasTarefas.tsx",
      "src/components/tasks/TarefasDoKit.tsx",
      "src/components/admin/positions/TaskExecutionTab.tsx",
    ]) {
      const texto = ler(rel);
      expect(texto).toContain("variante:");
      expect(texto).toMatch(/<Badge variant=\{aparencia\.variante\}>/);
      expect(texto).not.toContain("aparencia.classe");
    }
  });

  it("o mapa de ErrorBudget guarda a variante e a tela a repassa", () => {
    const texto = ler("src/pages/ErrorBudget.tsx");
    expect(texto).toContain('healthy: { label: "Saudável", variant: "success" }');
    expect(texto).toContain('critical: { label: "Crítico (90%+)", variant: "danger" }');
    expect(texto).toContain("<Badge variant={badge.variant}>");
    expect(texto).not.toContain("badge.className");
  });
});
