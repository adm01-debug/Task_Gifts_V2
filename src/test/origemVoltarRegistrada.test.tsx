import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { destinoRegistrado } from "@/lib/voltarPara";

const envolver = (state: unknown) =>
  ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[{ pathname: "/loja", state }]}>{children}</MemoryRouter>
  );

describe("origem registrada ao navegar", () => {
  it("aceita caminho interno com busca", () => {
    const { result } = renderHook(() => destinoRegistrado({ backTo: "/feed?filtro=equipe" }), {
      wrapper: envolver({ backTo: "/feed?filtro=equipe" }),
    });
    expect(result.current).toBe("/feed?filtro=equipe");
  });

  it("recusa URL externa e protocolo-relativa", () => {
    const externo = renderHook(() => destinoRegistrado({ backTo: "https://evil.example" }), {
      wrapper: envolver({ backTo: "https://evil.example" }),
    });
    expect(externo.result.current).toBeNull();

    const relativa = renderHook(() => destinoRegistrado({ backTo: "//evil.example" }), {
      wrapper: envolver({ backTo: "//evil.example" }),
    });
    expect(relativa.result.current).toBeNull();
  });

  it("sem o registro (navegacao normal) devolve null", () => {
    const { result } = renderHook(() => destinoRegistrado({}), { wrapper: envolver({}) });
    expect(result.current).toBeNull();
    expect(destinoRegistrado(null)).toBeNull();
  });
});