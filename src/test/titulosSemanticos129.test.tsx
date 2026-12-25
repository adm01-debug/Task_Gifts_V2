import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("Títulos de cartão e de aviso (etapa 129)", () => {
  it("CardTitle sai como h2 por padrão, sem perder a classe de tamanho", () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Chaves de API</CardTitle>
        </CardHeader>
      </Card>,
    );
    const titulo = screen.getByRole("heading", { level: 2, name: "Chaves de API" });
    expect(titulo.tagName).toBe("H2");
    expect(titulo.className).toContain("text-bloco");
  });

  it("CardTitle continua aceitando outro nível quando a tela precisa", () => {
    render(<CardTitle as="h3">Grupo interno</CardTitle>);
    expect(screen.getByRole("heading", { level: 3, name: "Grupo interno" }).tagName).toBe("H3");
  });

  it("AlertTitle não ocupa nível de título (sai como parágrafo)", () => {
    render(
      <Alert>
        <AlertTitle>Atenção</AlertTitle>
      </Alert>,
    );
    const aviso = screen.getByText("Atenção");
    expect(aviso.tagName).toBe("P");
    expect(screen.queryByRole("heading", { name: "Atenção" })).toBeNull();
  });

  it("os componentes base não voltam a declarar h3/h5", () => {
    const card = readFileSync(resolve(process.cwd(), "src/components/ui/card.tsx"), "utf-8");
    const alert = readFileSync(resolve(process.cwd(), "src/components/ui/alert.tsx"), "utf-8");
    expect(card).not.toContain('Tag = "h3"');
    expect(alert).not.toContain("<h5");
  });
});
