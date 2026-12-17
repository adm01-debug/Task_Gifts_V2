import { describe, it, expect, beforeEach, vi } from "vitest";
import { useEffect, useRef } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  OnboardingTourProvider,
  useOnboardingTour,
  useTour,
  type Tour,
} from "@/contexts/OnboardingTourContext";
import { TourLauncher } from "@/components/onboarding/TourLauncher";
import { lerProgresso, passoParaRetomar, gravarProgresso } from "@/lib/progressoDoTour";

// Estaveis: identidade nova a cada render vira laco nos useEffect do contexto.
const marcarNoServidor = vi.fn();
const tourNoServidor = { concluidoNoServidor: false, carregado: true, marcarNoServidor };
vi.mock("@/hooks/useTourNoServidor", () => ({
  useTourConcluidoNoServidor: () => tourNoServidor,
}));

const semUsuario = { user: null };
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => semUsuario,
}));

const haptics = { triggerHaptic: vi.fn() };
const sounds = { playSound: vi.fn() };
vi.mock("@/hooks/useHaptics", () => ({ useHaptics: () => haptics, triggerHaptic: vi.fn() }));
vi.mock("@/hooks/useFeedback", () => ({ useSoundFeedback: () => sounds }));

const tour: Tour = {
  id: "dashboard",
  name: "Tour do dashboard",
  triggerOnFirstVisit: false,
  steps: Array.from({ length: 7 }, (_, i) => ({
    id: `passo-${i}`,
    target: `[data-tour="p${i}"]`,
    title: `Passo ${i + 1}`,
    content: "conteudo",
  })),
};

/** Pula o tour no passo 4 de 7, como faz a pessoa que quer voltar depois. */
function CenaDoPulo() {
  useTour(tour);
  const { startTour, goToStep, skipTour, currentStep, isActive, availableTours } = useOnboardingTour();
  const etapa = useRef(0);
  useEffect(() => {
    // O registro acontece no efeito do `useTour`; espera ele para iniciar.
    if (etapa.current === 0) {
      if (availableTours.length === 0) return;
      etapa.current = 1;
      startTour(tour.id);
      return;
    }
    if (etapa.current === 1 && isActive) {
      etapa.current = 2;
      goToStep(3);
      return;
    }
    if (etapa.current === 2 && currentStep === 3) {
      etapa.current = 3;
      skipTour();
    }
  }, [startTour, goToStep, skipTour, isActive, currentStep, availableTours]);
  return <TourLauncher variant="minimal" />;
}

/** Apenas registra o tour e mostra o launcher, sem pular nada. */
function CenaComLauncher() {
  useTour(tour);
  return <TourLauncher variant="minimal" />;
}

describe("etapa 161 - retomar o tour do passo onde parou", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("guarda o passo pulado como dismissed", () => {
    render(
      <MemoryRouter>
        <OnboardingTourProvider>
          <CenaDoPulo />
        </OnboardingTourProvider>
      </MemoryRouter>,
    );

    return waitFor(() => {
      const progresso = lerProgresso("anonimo");
      expect(progresso.dashboard).toEqual({ status: "dismissed", lastStep: 3 });
    });
  });

  it("abre o launcher oferecendo retomar no passo 4 de 7", async () => {
    gravarProgresso("anonimo", { dashboard: { status: "dismissed", lastStep: 3 } });

    render(
      <MemoryRouter>
        <OnboardingTourProvider>
          <CenaComLauncher />
        </OnboardingTourProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Retomar tour (4/7)")).toBeTruthy();
  });

  it("tour concluido nao oferece retomada", () => {
    gravarProgresso("anonimo", { dashboard: { status: "completed", lastStep: 3 } });
    expect(passoParaRetomar(lerProgresso("anonimo"), "dashboard", 7)).toBe(0);
  });

  it("passo fora do intervalo cai no primeiro", () => {
    expect(passoParaRetomar({ dashboard: { status: "dismissed", lastStep: 99 } }, "dashboard", 7)).toBe(6);
    expect(passoParaRetomar({ dashboard: { status: "dismissed", lastStep: 3 } }, "dashboard", 0)).toBe(0);
  });
});
