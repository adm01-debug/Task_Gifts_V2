import { afterEach, describe, expect, it, vi } from "vitest";
import { rolarParaOAlvoDoHash } from "@/lib/deepLink";

/**
 * A13: o link direto `/profile#acessibilidade` precisa rolar E focar a secao.
 * Sem o foco o leitor de tela continua no topo da pagina e o usuario nao
 * descobre que o destino foi aberto.
 */
describe("rolarParaOAlvoDoHash", () => {
  afterEach(() => {
    history.replaceState(null, "", "/");
    document.body.innerHTML = "";
    vi.useRealTimers();
  });

  it("foca e rola ate o alvo do hash", () => {
    vi.useFakeTimers();
    const secao = document.createElement("section");
    secao.id = "acessibilidade";
    secao.scrollIntoView = vi.fn();
    document.body.appendChild(secao);
    history.replaceState(null, "", "/profile#acessibilidade");

    rolarParaOAlvoDoHash();
    vi.runAllTimers();

    expect(secao.scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(secao);
    expect(secao.getAttribute("tabindex")).toBe("-1");
  });

  it("nao quebra quando o alvo do hash nao existe", () => {
    vi.useFakeTimers();
    history.replaceState(null, "", "/profile#dispositivos");
    expect(() => {
      rolarParaOAlvoDoHash();
      vi.runAllTimers();
    }).not.toThrow();
  });

  it("nao faz nada sem hash", () => {
    vi.useFakeTimers();
    history.replaceState(null, "", "/profile");
    expect(() => {
      rolarParaOAlvoDoHash();
      vi.runAllTimers();
    }).not.toThrow();
  });
});
