import { act, render } from "@testing-library/react";
import { memo, useState } from "react";
import { describe, expect, it } from "vitest";
import { ThemeProvider, useTheme } from "@/hooks/useTheme";

/**
 * Etapa 117: o value do ThemeProvider era um objeto novo a cada render, então
 * todo consumidor re-renderizava junto, mesmo sem o tema mudar.
 */
describe("value estável do ThemeProvider (etapa 117)", () => {
  it("só re-renderiza o consumidor quando o tema muda", () => {
    let renders = 0;
    let alternar = () => {};
    let renderizarPai = () => {};

    const Consumidor = memo(function Consumidor() {
      alternar = useTheme().toggleTheme;
      renders += 1;
      return null;
    });
    const consumidor = <Consumidor />;
    function Pai() {
      const [, setN] = useState(0);
      renderizarPai = () => setN((n) => n + 1);
      return <ThemeProvider>{consumidor}</ThemeProvider>;
    }

    render(<Pai />);
    const depoisDeMontar = renders;

    act(() => renderizarPai());
    expect(renders).toBe(depoisDeMontar);

    act(() => alternar());
    expect(renders).toBe(depoisDeMontar + 1);
  });
});
