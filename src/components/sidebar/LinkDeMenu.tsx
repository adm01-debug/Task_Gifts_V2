import { motion } from "framer-motion";
import { Link } from "react-router-dom";

/**
 * Item de menu como link animado (etapa 146). `motion.create` recorta `onClick`
 * do tipo do Link; o wrapper devolve o tipo para a decisao de historico rodar
 * so no clique comum (Ctrl/Cmd, botao do meio e target seguem com o navegador).
 */
const LinkAnimado = motion.create(Link);

export const LinkDeMenu = LinkAnimado as unknown as React.ComponentType<{
  to: string;
  onClick?: (evento: React.MouseEvent<HTMLAnchorElement>) => void;
  className?: string;
  role?: string;
  tabIndex?: number;
  "aria-label"?: string;
  "aria-current"?: "page" | "location";
  onPointerEnter?: () => void;
  onFocus?: () => void;
  onTouchStart?: () => void;
  whileHover?: Record<string, unknown>;
  whileTap?: Record<string, unknown>;
  initial?: Record<string, unknown>;
  animate?: Record<string, unknown>;
  transition?: Record<string, unknown>;
  children?: React.ReactNode;
}>;
