import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ScreenFeedback } from "@/components/navigation/ScreenFeedback";
import {
  LIMITE_DO_COMENTARIO,
  devePerguntar,
  marcarPromptMostrado,
  rotaBloqueada,
  truncarComentario,
} from "@/services/uxFeedbackService";

const salvarVoto = vi.hoisted(() =>
  vi.fn((_voto: unknown) => Promise.resolve()),
);
vi.mock("@/services/uxFeedbackService", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/services/uxFeedbackService")>();
  return { ...real, salvarVotoDeTela: salvarVoto };
});

const montar = (caminho = "/campanhas/abc123") =>
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <ScreenFeedback />
    </MemoryRouter>,
  );

describe("ScreenFeedback (etapa 196)", () => {
  beforeEach(() => {
    localStorage.clear();
    salvarVoto.mockClear();
  });

  it("aparece depois de 2 s e some com 'Agora nao'", async () => {
    montar();
    expect(screen.queryByText("Esta tela ajudou?")).not.toBeInTheDocument();
    expect(
      await screen.findByText("Esta tela ajudou?", undefined, { timeout: 4000 }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /agora n/i }));
    expect(screen.queryByText("Esta tela ajudou?")).not.toBeInTheDocument();
  });

  it("nao aparece em /loja nem em /auth", async () => {
    montar("/loja");
    await new Promise((r) => setTimeout(r, 2300));
    expect(screen.queryByText("Esta tela ajudou?")).not.toBeInTheDocument();
  }, 10000);

  it("nao aparece dentro dos 14 dias do ultimo prompt", () => {
    marcarPromptMostrado("/outra");
    expect(devePerguntar("/campanhas/:id")).toBe(false);
  });

  it("nao repete na mesma rota por 30 dias, mas permite em outra", () => {
    const agora = Date.now();
    marcarPromptMostrado("/campanhas/:id", agora);
    expect(devePerguntar("/campanhas/:id", agora + 15 * 86_400_000)).toBe(false);
    expect(devePerguntar("/trilhas/:id", agora + 15 * 86_400_000)).toBe(true);
  });

  it("rotaBloqueada cobre /loja, /auth e recuperacao de senha", () => {
    expect(rotaBloqueada("/loja")).toBe(true);
    expect(rotaBloqueada("/loja/carrinho")).toBe(true);
    expect(rotaBloqueada("/auth")).toBe(true);
    expect(rotaBloqueada("/reset-password")).toBe(true);
    expect(rotaBloqueada("/campanhas/abc")).toBe(false);
  });

  it("texto livre e truncado em 280 e vazio vira null", () => {
    expect(truncarComentario("x".repeat(400))).toHaveLength(LIMITE_DO_COMENTARIO);
    expect(truncarComentario("   ")).toBeNull();
    expect(truncarComentario(null)).toBeNull();
  });

  it("votar 'Sim' grava 1 voto com a rota normalizada e agradece", async () => {
    montar();
    const botao = await screen.findByRole("button", { name: /sim/i }, { timeout: 4000 });
    await userEvent.click(botao);

    await waitFor(() => expect(salvarVoto).toHaveBeenCalledTimes(1));
    expect(salvarVoto.mock.calls[0]?.[0]).toMatchObject({ ajudou: true, rota: "/campanhas/:id" });
    expect(await screen.findByRole("status")).toHaveTextContent(/obrigado/i);
  }, 10000);
});
