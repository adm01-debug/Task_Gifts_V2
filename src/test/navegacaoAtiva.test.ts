import { describe, it, expect } from "vitest";
import {
  ariaCurrentDoItem,
  itemAtivo,
  itemCobreCaminho,
} from "@/lib/navegacaoAtiva";

const menu = [
  { label: "Engajamento", path: "/engajamento" },
  { label: "Canal de opiniões", path: "/engajamento/opinioes" },
  { label: "Loja", path: "/loja" },
  { label: "Administrar loja", path: "/loja/admin" },
  { label: "Ligas", path: "/leagues" },
  { label: "Dashboard", path: "/" },
];

const rotulo = (caminho: string, itens = menu) =>
  itemAtivo(caminho, itens)?.path ?? null;

describe("navegacaoAtiva", () => {
  it("casa por segmento, sem confundir prefixo de palavra", () => {
    expect(itemCobreCaminho("/leaguesX", "/leagues")).toBe(false);
    expect(itemCobreCaminho("/leagues/abc", "/leagues")).toBe(true);
    expect(itemCobreCaminho("/", "/")).toBe(true);
    expect(itemCobreCaminho("/loja", "/")).toBe(false);
  });

  it("ignora query, hash e barra final", () => {
    expect(itemCobreCaminho("/loja?item=1", "/loja")).toBe(true);
    expect(itemCobreCaminho("/loja/#topo", "/loja")).toBe(true);
    expect(itemCobreCaminho("/loja/", "/loja")).toBe(true);
  });

  it("so o item de caminho mais longo fica ativo", () => {
    expect(rotulo("/engajamento/opinioes")).toBe("/engajamento/opinioes");
    expect(rotulo("/loja/admin")).toBe("/loja/admin");
    expect(rotulo("/loja")).toBe("/loja");
    expect(rotulo("/loja/item/9")).toBe("/loja");
    expect(rotulo("/")).toBe("/");
  });

  it("devolve null quando nenhum item casa", () => {
    expect(rotulo("/qualquer-outra")).toBe(null);
  });

  it("aria-current: page na rota exata, location no ancestral ativo", () => {
    const ativo = itemAtivo("/loja/admin", menu);
    expect(ariaCurrentDoItem("/loja/admin", "/loja/admin", ativo)).toBe("page");
    expect(ariaCurrentDoItem("/loja/admin", "/loja", { path: "/loja" })).toBe("location");
    const ativoPai = itemAtivo("/loja/admin/x", [{ path: "/loja/admin" }]);
    expect(ativoPai?.path).toBe("/loja/admin");
    const ativoEngajamento = itemAtivo("/engajamento/opinioes", [{ path: "/engajamento" }]);
    expect(ariaCurrentDoItem("/engajamento/opinioes", "/engajamento", ativoEngajamento)).toBe(
      "location",
    );
    expect(ariaCurrentDoItem("/loja", "/loja/admin", ativo)).toBe(null);
  });

  it("nunca marca item que nao casa", () => {
    const ativo = itemAtivo("/leagues", menu);
    expect(ariaCurrentDoItem("/leagues", "/leaguesX", ativo)).toBe(null);
    expect(rotulo("/leaguesX")).toBe(null);
  });
});
