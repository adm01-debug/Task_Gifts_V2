import { createContext } from "react";
import type { OnboardingTourContextType } from "./OnboardingTourContext";

/** Separado do provider para quem pode ser montado sem ele (BotaoDeAjuda). */
export const OnboardingTourContext = createContext<OnboardingTourContextType | null>(null);
