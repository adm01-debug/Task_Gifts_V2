  import { motion, HTMLMotionProps } from "framer-motion";
 import { ReactNode, forwardRef } from "react";
 import { useLocation } from "react-router-dom";

interface PageTransitionProps extends HTMLMotionProps<"div"> {
  children: ReactNode;
}

/**
 * PageTransition - Fornece uma animação de transição suave entre páginas
 * Pode ser estendido para suportar diferentes tipos de animações (slide, fade, scale)
 */
 export const PageTransition = forwardRef<HTMLDivElement, PageTransitionProps>(
   ({ children, className, ...props }, ref) => {
     const location = useLocation();
     
      return (
        <motion.div
          key={location.pathname}
          ref={ref}
          // Sem blur: animar `filter` força repaint da página inteira a cada
          // troca de rota, e o blur(0px) do estado final mantém uma camada de
          // filtro viva de graça. Opacidade e deslocamento bastam.
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{
            duration: 0.25,
            ease: [0.23, 1, 0.32, 1],
          }}
          className={className}
          {...props}
        >
          {children}
        </motion.div>
      );
   }
 );

PageTransition.displayName = "PageTransition";