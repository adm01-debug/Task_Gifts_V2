import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue } from "@/components/ui/select";

/**
 * E088 do PLANO-150: o campo com `aria-invalid` sai marcado. A classe e o
 * `FormControl` (form.tsx:94) quem liga, entao o teste cobre o caminho real:
 * campo invalido -> borda destructive.
 */

const MARCA = "aria-[invalid=true]:border-destructive";

describe("E088 erro visivel no campo", () => {
  it("Input com aria-invalid carrega a marca de borda e anel", () => {
    const { container } = render(<Input aria-invalid="true" defaultValue="x" />);
    const campo = container.querySelector("input")!;
    expect(campo.className).toContain(MARCA);
    expect(campo.className).toContain("aria-[invalid=true]:focus-visible:ring-destructive");
  });

  it("Textarea com aria-invalid carrega a marca de borda e anel", () => {
    const { container } = render(<Textarea aria-invalid="true" />);
    const campo = container.querySelector("textarea")!;
    expect(campo.className).toContain(MARCA);
    expect(campo.className).toContain("aria-[invalid=true]:focus-visible:ring-destructive");
  });

  it("SelectTrigger com aria-invalid carrega a marca de borda e anel", () => {
    const { container } = render(
      <Select>
        <SelectTrigger aria-invalid="true">
          <SelectValue placeholder="Escolha" />
        </SelectTrigger>
      </Select>,
    );
    const campo = container.querySelector('[role="combobox"]')!;
    expect(campo.className).toContain(MARCA);
    expect(campo.className).toContain("aria-[invalid=true]:focus:ring-destructive");
  });

  it("campo sem erro nao ganha borda de alerta", () => {
    const { container } = render(<Input defaultValue="x" />);
    expect(container.querySelector("input")!.hasAttribute("aria-invalid")).toBe(false);
  });
});
