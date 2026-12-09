import { flushSync } from 'react-dom';
import { useNavigate, NavigateOptions, To } from 'react-router-dom';

/**
 * useViewTransition - Hook para navegação usando a View Transitions API
 * Proporciona transições nativas e fluidas entre estados da página
 */
export const useViewTransition = () => {
  const navigate = useNavigate();

  // Mesmas sobrecargas do NavigateFunction do react-router: `to` (com opções)
  // ou o delta do histórico (`-1`, usado pelo Voltar). As opções só vão quando
  // existem, para a chamada ficar idêntica à de quem usa `useNavigate`.
  const ir = (to: To | number, options?: NavigateOptions) => {
    if (typeof to === 'number') return navigate(to);
    if (options === undefined) return navigate(to);
    return navigate(to, options);
  };

  const navigateWithTransition = (to: To | number, options?: NavigateOptions) => {
    if (!document.startViewTransition) {
      ir(to, options);
      return;
    }

    document.startViewTransition(() => {
      flushSync(() => {
        ir(to, options);
      });
    });
  };

  return navigateWithTransition;
};