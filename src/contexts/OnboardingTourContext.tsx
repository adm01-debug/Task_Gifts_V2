import React, { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useTourConcluidoNoServidor } from "@/hooks/useTourNoServidor";

// Tour step configuration
export interface TourStep {
  id: string;
  target: string; // CSS selector
  title: string;
  content: string;
  placement?: "top" | "bottom" | "left" | "right" | "center";
  spotlightPadding?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
  skipable?: boolean;
}

export interface Tour {
  id: string;
  name: string;
  description?: string;
  steps: TourStep[];
  route?: string; // Only show on this route
  triggerOnFirstVisit?: boolean;
}

interface OnboardingTourContextType {
  // Current tour state
  activeTour: Tour | null;
  currentStep: number;
  isActive: boolean;
  
  // Tour management
  startTour: (tourId: string) => void;
  endTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (step: number) => void;
  skipTour: () => void;
  /** "Agora não": esconde o auto-start por 7 dias, sem marcar como concluído. */
  adiarTour: () => void;
  
  // Tour registration
  registerTour: (tour: Tour) => void;
  unregisterTour: (tourId: string) => void;
  
  // Completion tracking
  completedTours: string[];
  markTourComplete: (tourId: string) => void;
  resetTourProgress: (tourId?: string) => void;
  
  // Available tours
  availableTours: Tour[];
}

const OnboardingTourContext = createContext<OnboardingTourContextType | null>(null);

const STORAGE_KEY = "onboarding-tours-completed";
const STORAGE_ADIADO = "onboarding-tours-adiado";
const CHAVE_USUARIO_ANONIMO = "anonimo";
/** Etapa 177: espera antes de tomar a tela; o app termina de montar antes. */
const ATRASO_DO_AUTO_START_MS = 800;
/** "Agora não" esconde o tour por uma semana. */
const DIAS_DE_ADIAMENTO = 7;

export function OnboardingTourProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { user } = useAuth();
  // Etapa 177: a conclusao tambem fica no perfil, para nao repetir o tour em
  // outro aparelho (celular vs notebook) nem entre PWA e navegador.
  const { concluidoNoServidor, carregado: servidorCarregado, marcarNoServidor } = useTourConcluidoNoServidor();
  const chaveDoUsuario = user?.id ?? CHAVE_USUARIO_ANONIMO;
  const [tours, setTours] = useState<Map<string, Tour>>(new Map());
  const [activeTour, setActiveTour] = useState<Tour | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [completedTours, setCompletedTours] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(`${STORAGE_KEY}:${chaveDoUsuario}`);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [adiadoAte, setAdiadoAte] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_ADIADO)) || 0;
    } catch {
      return 0;
    }
  });

  // Troca de conta no mesmo aparelho: cada usuario tem a sua lista.
  const ultimaChave = useRef(chaveDoUsuario);
  if (ultimaChave.current !== chaveDoUsuario) {
    ultimaChave.current = chaveDoUsuario;
    let guardado: string[] = [];
    try {
      guardado = JSON.parse(localStorage.getItem(`${STORAGE_KEY}:${chaveDoUsuario}`) ?? "[]");
    } catch {
      // lista corrompida conta como vazia
    }
    setCompletedTours(guardado);
    setActiveTour(null);
    setCurrentStep(0);
  }

  // Persist completed tours
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}:${chaveDoUsuario}`, JSON.stringify(completedTours));
      // A chave antiga (sem usuario) continua sendo escrita para leitores que
      // ainda nao migraram; some quando nao houver mais ninguem usando.
      localStorage.setItem(STORAGE_KEY, JSON.stringify(completedTours));
    } catch {
      // Ignore storage errors
    }
  }, [completedTours, chaveDoUsuario]);

  const _marcarSeFaltar = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      setCompletedTours((prev) => {
        const novos = ids.filter((id) => !prev.includes(id));
        return novos.length ? [...prev, ...novos] : prev;
      });
      marcarNoServidor();
    },
    [marcarNoServidor],
  );

  // Check for first-visit tours when route changes
  useEffect(() => {
    if (activeTour) return; // Don't interrupt active tour
    // Sem saber o estado do servidor o tour pode reaparecer para quem ja' viu.
    if (user && !servidorCarregado) return;
    // /auth nunca: o spotlight cobriria o formulario de entrada.
    if (location.pathname.startsWith("/auth")) return;
    // Chegada por push/deep link: a pessoa veio ver o item do aviso, nao um tour.
    const params = new URLSearchParams(location.search);
    if (params.get("from") === "push") return;
    if (adiadoAte > Date.now()) return;
    if (concluidoNoServidor) return;

    const pendentes = Array.from(tours.values()).filter(
      (tour) =>
        tour.triggerOnFirstVisit &&
        !completedTours.includes(tour.id) &&
        (!tour.route || location.pathname === tour.route),
    );
    if (pendentes.length === 0) return;

    // Dialog ou folha aberta (notificacao, resgate, confirmacao): espera.
    const ocupado = () =>
      typeof document !== "undefined" &&
      !!document.querySelector('[role="dialog"], [role="alertdialog"]');
    const iniciar = () => {
      if (pendentes.length === 0 || ocupado()) return;
      setActiveTour(pendentes[0]);
      setCurrentStep(0);
    };
    if (ocupado()) return;
    const timer = window.setTimeout(iniciar, ATRASO_DO_AUTO_START_MS);
    return () => window.clearTimeout(timer);
  }, [
    location.pathname,
    location.search,
    tours,
    completedTours,
    activeTour,
    adiadoAte,
    concluidoNoServidor,
    servidorCarregado,
    user,
  ]);

  const registerTour = useCallback((tour: Tour) => {
    setTours((prev) => new Map(prev).set(tour.id, tour));
  }, []);

  const unregisterTour = useCallback((tourId: string) => {
    setTours((prev) => {
      const next = new Map(prev);
      next.delete(tourId);
      return next;
    });
  }, []);

  const startTour = useCallback((tourId: string) => {
    const tour = tours.get(tourId);
    if (tour) {
      setActiveTour(tour);
      setCurrentStep(0);
    }
  }, [tours]);

  const endTour = useCallback(() => {
    if (activeTour) {
      setCompletedTours((prev) =>
        prev.includes(activeTour.id) ? prev : [...prev, activeTour.id]
      );
      marcarNoServidor();
    }
    setActiveTour(null);
    setCurrentStep(0);
  }, [activeTour, marcarNoServidor]);

  /** "Agora não": some por uma semana sem marcar como visto no servidor. */
  const adiarTour = useCallback(() => {
    const ate = Date.now() + DIAS_DE_ADIAMENTO * 24 * 60 * 60 * 1000;
    setAdiadoAte(ate);
    try {
      localStorage.setItem(STORAGE_ADIADO, String(ate));
    } catch {
      // Ignore storage errors
    }
    setActiveTour(null);
    setCurrentStep(0);
  }, []);

  const nextStep = useCallback(() => {
    if (!activeTour) return;
    
    if (currentStep < activeTour.steps.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      endTour();
    }
  }, [activeTour, currentStep, endTour]);

  const prevStep = useCallback(() => {
    setCurrentStep((prev) => Math.max(0, prev - 1));
  }, []);

  const goToStep = useCallback((step: number) => {
    if (activeTour && step >= 0 && step < activeTour.steps.length) {
      setCurrentStep(step);
    }
  }, [activeTour]);

  const skipTour = useCallback(() => {
    if (activeTour) {
      setCompletedTours((prev) =>
        prev.includes(activeTour.id) ? prev : [...prev, activeTour.id]
      );
      marcarNoServidor();
    }
    setActiveTour(null);
    setCurrentStep(0);
  }, [activeTour, marcarNoServidor]);

  const markTourComplete = useCallback((tourId: string) => {
    setCompletedTours((prev) => 
      prev.includes(tourId) ? prev : [...prev, tourId]
    );
  }, []);

  const resetTourProgress = useCallback((tourId?: string) => {
    if (tourId) {
      setCompletedTours((prev) => prev.filter((id) => id !== tourId));
    } else {
      setCompletedTours([]);
    }
  }, []);

  const valorDoContexto = useMemo(
    () => ({
      activeTour,
      currentStep,
      isActive: !!activeTour,
      startTour,
      endTour,
      nextStep,
      prevStep,
      goToStep,
      skipTour,
      adiarTour,
      registerTour,
      unregisterTour,
      completedTours,
      markTourComplete,
      resetTourProgress,
      availableTours: Array.from(tours.values()),
    }),
    [
      activeTour,
      currentStep,
      startTour,
      endTour,
      nextStep,
      prevStep,
      goToStep,
      skipTour,
      adiarTour,
      registerTour,
      unregisterTour,
      completedTours,
      markTourComplete,
      resetTourProgress,
      tours,
    ]
  );

  return (
    <OnboardingTourContext.Provider
      value={valorDoContexto}
    >
      {children}
    </OnboardingTourContext.Provider>
  );
}

export function useOnboardingTour() {
  const context = useContext(OnboardingTourContext);
  if (!context) {
    throw new Error("useOnboardingTour must be used within OnboardingTourProvider");
  }
  return context;
}

// Hook to register a tour
export function useTour(tour: Tour) {
  const { registerTour, unregisterTour } = useOnboardingTour();
  
  useEffect(() => {
    registerTour(tour);
    return () => unregisterTour(tour.id);
  }, [tour, registerTour, unregisterTour]);
}
