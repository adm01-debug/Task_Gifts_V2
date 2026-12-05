/**
 * A pessoa pediu menos movimento (no sistema ou no toggle do app)?
 *
 * O framer-motion e o CSS do app ja respeitam isso; rolagem programaticamente
 * "smooth" (`scrollTo`/`scrollIntoView`) nao, e um salto de tela inteira e
 * justamente o que incomoda quem tem sensibilidade a movimento.
 */
export function prefereReduzirMovimento(): boolean {
  if (typeof window === "undefined") return false;
  if (document.documentElement.classList.contains("reduce-motion")) return true;
  return typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;
}

/** `"smooth"` normalmente; `"auto"` (salto) quando o movimento foi reduzido. */
export function comportamentoDeRolagem(): ScrollBehavior {
  return prefereReduzirMovimento() ? "auto" : "smooth";
}
