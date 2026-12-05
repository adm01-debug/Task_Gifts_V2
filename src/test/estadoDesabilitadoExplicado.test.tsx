import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";

const comProvider = (ui: React.ReactNode) => render(<TooltipProvider>{ui}</TooltipProvider>);

describe("estado desabilitado com motivo", () => {
  it("descreve o bloqueio pelo leitor de tela e continua focavel", async () => {
    comProvider(
      <Button disabled disabledReason="Disponível a partir das 08:00">
        Registrar ponto
      </Button>,
    );
    const botao = screen.getByRole("button", { name: "Registrar ponto" });

    expect(botao).toHaveAttribute("aria-disabled", "true");
    expect(botao).not.toBeDisabled();
    expect(botao).toHaveAccessibleDescription("Disponível a partir das 08:00");

    await userEvent.tab();
    expect(botao).toHaveFocus();
  });

  it("não executa a ação bloqueada", async () => {
    const aoClicar = vi.fn();
    comProvider(
      <Button disabled disabledReason="Saldo insuficiente" onClick={aoClicar}>
        Resgatar
      </Button>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Resgatar" }));
    expect(aoClicar).not.toHaveBeenCalled();
  });

  it("sem motivo, mantém o atributo disabled nativo", () => {
    comProvider(<Button disabled>Enviar</Button>);
    const botao = screen.getByRole("button", { name: "Enviar" });

    expect(botao).toBeDisabled();
    expect(botao).not.toHaveAttribute("aria-describedby");
  });

  it("usa fundo neutro sem opacidade para não sumir no tema claro", () => {
    comProvider(
      <Button disabled disabledReason="Aguarde o processamento">
        Concluir
      </Button>,
    );
    const classes = screen.getByRole("button", { name: "Concluir" }).className;

    expect(classes).toContain("disabled:bg-muted");
    expect(classes).toContain("disabled:text-muted-foreground");
    expect(classes).not.toContain("disabled:opacity-50");
    expect(classes).not.toContain("disabled:pointer-events-none");
  });
});
