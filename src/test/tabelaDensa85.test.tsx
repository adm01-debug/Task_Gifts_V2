import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function Tabela({ numeric = false }: { numeric?: boolean }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Chave</TableHead>
          <TableHead numeric={numeric}>Usos</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>chave-1</TableCell>
          <TableCell numeric={numeric}>12</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

/** E085 do PLANO-150: tabela mais densa, com o nome das colunas sempre visivel. */
describe("E085: tabela base densa e com cabecalho fixo", () => {
  it("cabecalho tem 40 px e fica preso no topo", () => {
    render(<Tabela />);
    const th = screen.getByRole("columnheader", { name: "Chave" });
    expect(th.className).toContain("h-10");
    expect(th.className).toContain("sticky");
    expect(th.className).toContain("top-0");
    expect(th.className).toContain("z-raised");
    expect(th.className).toContain("bg-card");
    expect(th.className).not.toContain("h-12");
  });

  it("celula usa 8 px de respiro vertical (linha de 44 px ou menos)", () => {
    render(<Tabela />);
    const td = screen.getByRole("cell", { name: "chave-1" });
    expect(td.className).toContain("px-4");
    expect(td.className).toContain("py-2");
    expect(td.className).not.toContain("p-4 ");
  });

  it("coluna numerica alinha a direita com largura fixa por digito", () => {
    render(<Tabela numeric />);
    for (const nome of ["Usos", "12"]) {
      const el = screen.getByText(nome);
      expect(el.className, nome).toContain("text-right");
      expect(el.className, nome).toContain("tabular-nums");
    }
  });

  it("sem a marca numeric o texto continua alinhado a esquerda", () => {
    render(<Tabela />);
    const th = screen.getByRole("columnheader", { name: "Usos" });
    expect(th.className).toContain("text-left");
    expect(th.className).not.toContain("tabular-nums");
  });
});
