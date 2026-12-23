import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminTabsList } from "@/components/admin/AdminTabsList";

/**
 * Anexo A23: mesma barra de abas em todas as telas, com rolagem horizontal no
 * celular. O admin tem 26 abas; sem rolagem a barra estourava a largura da
 * pagina e a ultima aba ficava fora do alcance.
 */

const listaDeAbas = () => document.querySelector('[role="tablist"]');

describe("barra de abas com rolagem (A23)", () => {
  it("a barra rola na horizontal em vez de estourar a pagina", () => {
    render(
      <Tabs value="overview">
        <AdminTabsList />
      </Tabs>,
    );

    const lista = listaDeAbas();
    expect(lista?.className).toContain("overflow-x-auto");
    expect(lista?.className).toContain("max-w-full");
    expect(lista?.className).toContain("overscroll-x-contain");
  });

  it("a barra comeca alinhada a esquerda no celular e, quando sobra espaco, centraliza no desktop", () => {
    render(
      <Tabs value="overview">
        <AdminTabsList />
      </Tabs>,
    );

    const lista = listaDeAbas();
    expect(lista?.className).toContain("justify-start");
    expect(lista?.className).toContain("sm:[justify-content:safe_center]");
  });

  it("as abas nao encolhem: a barra e que rola", () => {
    render(
      <Tabs value="overview">
        <AdminTabsList />
      </Tabs>,
    );

    const abas = screen.getAllByRole("tab");
    expect(abas.length).toBe(26);
    expect(abas.every((aba) => aba.className.includes("shrink-0"))).toBe(true);
  });

  it("barra curta usa exatamente o mesmo componente base", () => {
    render(
      <Tabs value="a">
        <TabsList>
          <TabsTrigger value="a">Um</TabsTrigger>
          <TabsTrigger value="b">Dois</TabsTrigger>
        </TabsList>
      </Tabs>,
    );

    const lista = listaDeAbas();
    expect(lista?.className).toContain("overflow-x-auto");
    expect(lista?.className).toContain("bg-muted");
    expect(screen.getByRole("tab", { name: "Dois" }).className).toContain("shrink-0");
  });
});
