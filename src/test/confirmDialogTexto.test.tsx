import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { ConfirmDialog } from "@/components/ConfirmDialog";

/**
 * Anexo A9: enquanto a acao roda o botao de confirmar diz o que esta
 * acontecendo ("Salvando…", "Excluindo…"), e nao um "Aguarde…" generico que
 * nao informa qual operacao esta em curso.
 */

const semAcao = () => {};

describe("ConfirmDialog", () => {
  it("usa o texto de carregamento informado", () => {
    render(
      <ConfirmDialog
        open
        onOpenChange={semAcao}
        title="Excluir quest"
        description="Esta ação não pode ser desfeita."
        confirmText="Excluir"
        loading
        loadingText="Excluindo…"
        onConfirm={semAcao}
      />,
    );

    expect(screen.getByRole("button", { name: "Excluindo…" })).toBeDisabled();
  });

  it("mantem o rotulo da acao quando nada esta rodando", () => {
    render(
      <ConfirmDialog
        open
        onOpenChange={semAcao}
        title="Excluir quest"
        description="Esta ação não pode ser desfeita."
        confirmText="Excluir"
        loadingText="Excluindo…"
        onConfirm={semAcao}
      />,
    );

    expect(screen.getByRole("button", { name: "Excluir" })).toBeEnabled();
    expect(screen.queryByText("Excluindo…")).not.toBeInTheDocument();
  });
});
