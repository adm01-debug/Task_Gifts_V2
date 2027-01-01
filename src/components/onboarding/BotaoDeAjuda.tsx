import { useContext, type ComponentProps } from "react";
import { OnboardingTourContext } from "@/contexts/onboardingTourBase";
import { TourLauncher } from "./TourLauncher";

/**
 * "Ajuda e tours" dentro do cabecalho da tela. Solto no App ele ocupava uma
 * faixa propria e empurrava a pagina inteira ~45px para baixo.
 * Fora do provider (telas isoladas em teste ou storybook) nao aparece.
 */
export function BotaoDeAjuda(props: ComponentProps<typeof TourLauncher>) {
  return useContext(OnboardingTourContext) ? <TourLauncher {...props} /> : null;
}
