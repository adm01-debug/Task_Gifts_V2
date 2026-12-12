import { useEffect } from "react";
import { useOnboardingTour } from "@/contexts/OnboardingTourContext";
import { allTours } from "./tours/dashboardTour";

/**
 * Registra os tours estaticos no contexto. Sem isto `availableTours` fica vazio,
 * o TourLauncher nao aparece e o auto-start por rota nunca dispara.
 */
export const ToursPadraoRegistrar = () => {
  const { registerTour, unregisterTour } = useOnboardingTour();

  useEffect(() => {
    allTours.forEach(registerTour);
    return () => allTours.forEach((tour) => unregisterTour(tour.id));
  }, [registerTour, unregisterTour]);

  return null;
};
