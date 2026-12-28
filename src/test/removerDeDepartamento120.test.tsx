import { afterEach, describe, expect, it, vi } from "vitest";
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
  afterEach(() => vi.restoreAllMocks());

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

  // As duas pilhas de camadas do Radix (menu e dialogo) deixavam o body com
  // pointer-events:none para sempre, e nenhum clique funcionava ate recarregar.
  it.each(["Cancelar", "Remover"])("depois de %s a tela continua clicavel", async (botao) => {
    const usuario = userEvent.setup();
    montar(vi.fn());

    await escolherDepartamento(usuario);
    await usuario.click(await screen.findByRole("button", { name: botao }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());

    expect(document.body.style.pointerEvents).not.toBe("none");
    await escolherDepartamento(usuario);
    expect(await screen.findByRole("alertdialog")).toBeInTheDocument();
  });

  it("o texto mantem o departamento durante a animacao de saida", async () => {
    // jsdom nao anima: com um animationName na saida, o Radix segura o dialogo na tela.
    const estiloReal = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) => {
      const estilo = estiloReal(el, pseudo);
      if (el.getAttribute("role") === "alertdialog") {
        Object.defineProperty(estilo, "animationName", {
          configurable: true,
          get: () => (el.getAttribute("data-state") === "closed" ? "sair" : "entrar"),
        });
      }
      return estilo;
    });
    const usuario = userEvent.setup();
    montar(vi.fn());

    await escolherDepartamento(usuario);
    await usuario.click(await screen.findByRole("button", { name: "Cancelar" }));

    const dialogo = screen.getByRole("alertdialog", { hidden: true });
    expect(dialogo).toHaveAttribute("data-state", "closed");
    expect(dialogo).toHaveTextContent("Ana Souza deixa de fazer parte de Comercial.");
  });
});
