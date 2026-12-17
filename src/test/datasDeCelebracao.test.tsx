import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  perfil: { id: "u1", birth_date: null, hire_date: null } as Record<string, unknown> | null,
  updateProfileDates: vi.fn(async () => undefined),
  generateAnnualCelebrations: vi.fn(async () => undefined),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  loggerApiError: vi.fn(),
}));

vi.mock("@/hooks/useProfiles", () => ({
  useCurrentProfile: () => ({ data: h.perfil }),
  profileKeys: { current: () => ["profiles", "current"] },
}));
vi.mock("@/services/celebrationsService", () => ({
  celebrationsService: {
    updateProfileDates: h.updateProfileDates,
    generateAnnualCelebrations: h.generateAnnualCelebrations,
  },
}));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: h.loggerApiError } }));
vi.mock("sonner", () => ({ toast: { success: h.toastSuccess, error: h.toastError } }));

import { MyCelebrationDatesCard } from "@/components/profile/MyCelebrationDatesCard";

const renderizar = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MyCelebrationDatesCard />
    </QueryClientProvider>,
  );
};

describe("Card de datas de celebração", () => {
  beforeEach(() => {
    h.perfil = { id: "u1", birth_date: null, hire_date: null };
    vi.clearAllMocks();
  });

  it("grava as duas datas e recalcula as celebrações do ano", async () => {
    renderizar();

    fireEvent.change(screen.getByLabelText("Data de nascimento"), { target: { value: "1990-05-10" } });
    fireEvent.change(screen.getByLabelText("Data de admissão"), { target: { value: "2020-03-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar datas" }));

    await waitFor(() => expect(h.updateProfileDates).toHaveBeenCalledWith("1990-05-10", "2020-03-01"));
    expect(h.generateAnnualCelebrations).toHaveBeenCalledWith("u1");
  });

  it("mostra as datas já salvas no perfil", () => {
    h.perfil = { id: "u1", birth_date: "1985-01-20", hire_date: "2019-07-15" };
    renderizar();

    expect(screen.getByLabelText("Data de nascimento")).toHaveValue("1985-01-20");
    expect(screen.getByLabelText("Data de admissão")).toHaveValue("2019-07-15");
  });

  it("recusa data no futuro sem tocar no banco", async () => {
    renderizar();

    fireEvent.change(screen.getByLabelText("Data de nascimento"), { target: { value: "2999-01-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar datas" }));

    await waitFor(() => expect(h.toastError).toHaveBeenCalled());
    expect(h.updateProfileDates).not.toHaveBeenCalled();
  });

  it("exige ao menos uma data", async () => {
    h.perfil = { id: "u1", birth_date: "1985-01-20", hire_date: null };
    renderizar();

    fireEvent.change(screen.getByLabelText("Data de nascimento"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar datas" }));

    await waitFor(() => expect(h.toastError).toHaveBeenCalled());
    expect(h.updateProfileDates).not.toHaveBeenCalled();
  });
});
