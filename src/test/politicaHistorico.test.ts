import { describe, expect, it, vi } from "vitest";
import { navegarComoAba } from "@/components/sidebar/sidebarNavigation";

describe("politica de historico da navegacao (etapa 35)", () => {
  it("trocar de area usa replace, sem empilhar historico", () => {
    const navegar = vi.fn();
    navegarComoAba(navegar, "/metas", "/");

    expect(navegar).toHaveBeenCalledWith("/metas", { replace: true });
  });

  it("tocar na area ja ativa nao navega e volta ao topo", () => {
    const navegar = vi.fn();
    const rolar = vi.spyOn(window, "scrollTo").mockImplementation(() => {});

    navegarComoAba(navegar, "/metas", "/metas");

    expect(navegar).not.toHaveBeenCalled();
    expect(rolar).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
    rolar.mockRestore();
  });

  it("cinco toques na area ativa nao criam nenhuma entrada nova", () => {
    const navegar = vi.fn();
    const rolar = vi.spyOn(window, "scrollTo").mockImplementation(() => {});

    for (let i = 0; i < 5; i++) navegarComoAba(navegar, "/metas", "/metas");

    expect(navegar).not.toHaveBeenCalled();
    expect(rolar).toHaveBeenCalledTimes(5);
    rolar.mockRestore();
  });
});
