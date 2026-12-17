import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { OnboardingTourProvider, useOnboardingTour } from "@/contexts/OnboardingTourContext";
import { ToursPadraoRegistrar } from "@/components/onboarding/ToursPadraoRegistrar";
import { TourLauncher } from "@/components/onboarding/TourLauncher";
import { allTours } from "@/components/onboarding/tours/dashboardTour";

const tourNoServidor = { concluidoNoServidor: false, carregado: true, marcarNoServidor: vi.fn() };
vi.mock("@/hooks/useTourNoServidor", () => ({
  useTourConcluidoNoServidor: () => tourNoServidor,
}));

const semUsuario = { user: null };
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => semUsuario,
}));

vi.mock("@/hooks/useHaptics", () => ({ useHaptics: () => ({ triggerHaptic: vi.fn() }), triggerHaptic: vi.fn() }));
vi.mock("@/hooks/useFeedback", () => ({ useSoundFeedback: () => ({ playSound: vi.fn() }) }));

function Sonda() {
  const { availableTours } = useOnboardingTour();
  return (
    <span data-testid="tours">{availableTours.map((t) => t.id).sort().join(",")}</span>
  );
}

function Cena() {
  return (
    <MemoryRouter>
      <OnboardingTourProvider>
        <ToursPadraoRegistrar />
        <Sonda />
        <TourLauncher variant="minimal" />
      </OnboardingTourProvider>
    </MemoryRouter>
  );
}

describe("tours padrao registrados", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("registra todos os tours estaticos e o launcher deixa de sumir", async () => {
    render(<Cena />);
    expect(await screen.findByText("Iniciar tour")).toBeTruthy();
    expect(screen.getByTestId("tours").textContent).toBe(
      allTours.map((t) => t.id).sort().join(","),
    );
  });

  it("remontar o app nao duplica os tours", async () => {
    const primeira = render(<Cena />);
    await screen.findByText("Iniciar tour");
    primeira.unmount();
    render(<Cena />);
    expect(await screen.findByText("Iniciar tour")).toBeTruthy();
    expect(screen.getByTestId("tours").textContent?.split(",")).toHaveLength(allTours.length);
  });
});
