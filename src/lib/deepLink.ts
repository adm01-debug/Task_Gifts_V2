/**
 * O react-router nao rola para o hash da URL (`/profile#acessibilidade`).
 * A cada troca de hash, foca e rola ate o alvo (que tem `scroll-mt`).
 */
export function rolarParaOAlvoDoHash(): () => void {
  if (typeof window === "undefined") return () => {};
  const aplicar = () => {
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (!id) return;
    window.setTimeout(() => {
      const alvo = document.getElementById(id);
      if (!alvo) return;
      if (!alvo.hasAttribute("tabindex")) alvo.setAttribute("tabindex", "-1");
      alvo.focus({ preventScroll: true });
      alvo.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 60);
  };
  window.addEventListener("hashchange", aplicar);
  aplicar();
  return aplicar;
}
