/**
 * Etapa 195: prova que os formulários de negócio chamam o medidor de abandono.
 * Aqui o OpiniaoComposer é o representante — sem rede: só foco e digitação.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { OpinionComposer } from "@/components/engagement/opinions/OpinionComposer";
import { eventosNaFila, limparEventos } from "@/lib/trackEventos";

const eventos = (nome: string) =>
  eventosNaFila().filter((e) => e.evento === nome);

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <OpinionComposer />
    </QueryClientProvider>,
  );
}

describe("adoção do useFormTelemetry nos formulários (etapa 195)", () => {
  beforeEach(() => limparEventos());
  afterEach(() => limparEventos());

  it("focar e digitar inicia a medição e sair sem enviar registra abandono", async () => {
    const user = userEvent.setup();
    const { unmount } = montar();

    await user.click(screen.getByLabelText(/assunto/i));
    await user.type(
      screen.getByLabelText(/sua manifestação/i),
      "texto sem enviar",
    );

    expect(eventos("form_start")).toHaveLength(1);
    expect(eventos("form_start")[0].dados).toMatchObject({
      form: "opinion_composer",
    });

    unmount();

    const abandonos = eventos("form_abandon");
    expect(abandonos).toHaveLength(1);
    expect(abandonos[0].dados).toMatchObject({ form: "opinion_composer" });
    // Nunca o texto digitado.
    expect(JSON.stringify(eventosNaFila())).not.toContain("texto sem enviar");
  });
});
