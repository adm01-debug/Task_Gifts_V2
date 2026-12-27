import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UserRow } from "@/components/admin/users/UserRow";

/** Plano 200 n.120: um clique no menu nao remove a pessoa do departamento. */

const montar = (onRemoveDeptMember: (id: string) => void) =>
  render(
    <UserRow
      user={{ id: "u1", display_name: "Ana Souza", email: "ana@exemplo.com", avatar_url: null, level: 1, streak: 0, coins: 0 }}
      index={0}
      isSelected={false}
      onSelect={vi.fn()}
      userRoles={[]}
      userDepts={[{ id: "membro-1", name: "Comercial", isManager: false }]}
      onAssignRole={vi.fn()}
      onAssignDept={vi.fn()}
      onRemoveRole={vi.fn()}
      onRemoveDeptMember={onRemoveDeptMember}
      removingDeptMemberId={null}
    />,
  );

const escolherDepartamento = async (usuario: ReturnType<typeof userEvent.setup>) => {
  await usuario.click(screen.getByRole("button", { name: /opções do usuário/i }));
  await usuario.click(await screen.findByRole("menuitem", { name: /comercial/i }));
};

describe("remover do departamento", () => {
  it("pede confirmacao com pessoa e departamento, e cancelar nao remove", async () => {
    const remover = vi.fn();
    const usuario = userEvent.setup();
    montar(remover);

    await escolherDepartamento(usuario);

    const dialogo = await screen.findByRole("alertdialog");
    expect(dialogo).toHaveTextContent("Ana Souza deixa de fazer parte de Comercial.");
    expect(remover).not.toHaveBeenCalled();

    await usuario.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(remover).not.toHaveBeenCalled();
  });

  it("confirmar remove o vinculo escolhido uma vez", async () => {
    const remover = vi.fn();
    const usuario = userEvent.setup();
    montar(remover);

    await escolherDepartamento(usuario);
    await usuario.click(await screen.findByRole("button", { name: "Remover" }));

    expect(remover).toHaveBeenCalledTimes(1);
    expect(remover).toHaveBeenCalledWith("membro-1");
  });
});
