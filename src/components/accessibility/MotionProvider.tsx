import { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { useAccessibilityOpcoes } from "./AccessibilityProvider";

/**
 * Fonte unica de "respeitar menos movimento" para o framer-motion.
 *
 * `reducedMotion="user"` faz a biblioteca inteira obedecer à preferencia do
 * sistema (o CSS sozinho nao segura animacao feita por JS). Quando a pessoa
 * liga "Reduzir animacoes" nas configuracoes do app, o mesmo valor e aplicado
 * por cima: o toggle vale mesmo em aparelho que nao pede menos movimento.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const acessibilidade = useAccessibilityOpcoes();
  return (
    <MotionConfig reducedMotion={acessibilidade?.settings.reducedMotion ? "always" : "user"}>
      {children}
    </MotionConfig>
  );
}
