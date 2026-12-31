import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const eventos = { current: [] as Array<Record<string, unknown>> };

vi.mock("@/hooks/useSeasonalEvents", () => ({
  useActiveSeasonalEvents: () => ({ events: eventos.current, isLoading: false }),
}));

import { SeasonalEventBanner } from "@/components/SeasonalEventBanner";

const evento = (multiplicador: number) => ({
  id: "e1",
  title: "Semana de Ouro",
  description: "Ganhe o dobro de XP",
  banner_color: "#f59e0b",
  xp_multiplier: multiplicador,
  starts_at: new Date(Date.now() - 86400000).toISOString(),
  ends_at: new Date(Date.now() + 3 * 86400000).toISOString(),
  icon: null,
  event_type: "sazonal",
  xp_reward: 0,
  coin_reward: 0,
  background_image_url: null,
  is_active: true,
});

const desenhar = () =>
  render(
    <MemoryRouter>
      <SeasonalEventBanner />
    </MemoryRouter>,
  );

describe("faixa de evento sazonal", () => {
  beforeEach(() => {
    eventos.current = [];
  });

  it("mostra o multiplicador quando ele existe", () => {
    eventos.current = [evento(2)];
    desenhar();
    expect(screen.getByText("2x XP")).toBeTruthy();
  });

  it("nao mostra selo de XP quando o multiplicador e 1", () => {
    eventos.current = [evento(1)];
    desenhar();
    expect(screen.queryByText("1x XP")).toBeNull();
  });

  it("nao promete drops que nao existem", () => {
    eventos.current = [evento(2)];
    desenhar();
    expect(screen.queryByText(/drops/i)).toBeNull();
  });
});
