import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { comportamentoDeRolagem, prefereReduzirMovimento } from "@/lib/motionPreference";
import { navegarComoAba } from "@/components/sidebar/sidebarNavigation";

const matchMedia = vi.fn();

beforeEach(() => {
  // O setup do vitest ja define window.matchMedia como espiao nao configuravel.
  window.matchMedia = matchMedia as unknown as typeof window.matchMedia;
  document.documentElement.classList.remove("reduce-motion");
});

afterEach(() => {
  document.documentElement.classList.remove("reduce-motion");
});

describe("rolagem com movimento reduzido", () => {
  it("no sistema sem preferencia a rolagem continua suave", () => {
    matchMedia.mockReturnValue({ matches: false });
    expect(prefereReduzirMovimento()).toBe(false);
    expect(comportamentoDeRolagem()).toBe("smooth");
  });

  it("prefers-reduced-motion do sistema vira salto (auto)", () => {
    matchMedia.mockReturnValue({ matches: true });
    expect(prefereReduzirMovimento()).toBe(true);
    expect(comportamentoDeRolagem()).toBe("auto");
  });

  it("o toggle Reduzir animacoes do app tambem vira salto", () => {
    matchMedia.mockReturnValue({ matches: false });
    document.documentElement.classList.add("reduce-motion");
    expect(comportamentoDeRolagem()).toBe("auto");
  });

  it("tocar na aba ja ativa usa rolagem sem animacao quando reduzido", () => {
    const espiao = vi.fn();
    window.scrollTo = espiao as unknown as typeof window.scrollTo;
    matchMedia.mockReturnValue({ matches: true });

    navegarComoAba(vi.fn(), "/inicio", "/inicio");

    expect(espiao).toHaveBeenCalledWith({ top: 0, behavior: "auto" });
  });
});
