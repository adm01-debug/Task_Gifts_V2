import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { AssignmentsTab } from "@/components/admin/positions/AssignmentsTab";

beforeAll(() => {
  // Radix precisa destes stubs no jsdom para abrir Select/Dialog.
  Element.prototype.hasPointerCapture = vi.fn();
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

const props = {
  userPositions: [],
  profiles: [{ id: "u1", display_name: "Ana", email: "ana@x.com" }],
  onAssign: vi.fn(),
  onRemove: vi.fn(),
  isAssigning: false,
};

describe("vinculo usuario-cargo so aceita cargo ativo", () => {
  it("mostra o cargo ativo no seletor de atribuicao", async () => {
    const user = userEvent.setup();
    render(<AssignmentsTab {...props} positions={[{ id: "p1", name: "Analista" }]} />);

    await user.click(screen.getByRole("button", { name: /Atribuir cargo/i }));

    expect(screen.queryByText(/Nenhum cargo ativo/i)).toBeNull();
    await user.click(screen.getByLabelText("Cargo *"));
    expect(await screen.findByRole("option", { name: "Analista" })).toBeTruthy();
  });

  it("avisa quando nenhum cargo esta ativo", async () => {
    const user = userEvent.setup();
    render(<AssignmentsTab {...props} positions={[]} />);

    await user.click(screen.getByRole("button", { name: /Atribuir cargo/i }));

    expect(await screen.findByText(/Nenhum cargo ativo/i)).toBeTruthy();
  });
});
