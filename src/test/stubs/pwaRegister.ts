/**
 * Stub dos modulos virtuais de vite-plugin-pwa usados nos testes (etapa 61).
 * Cada teste que precisa controlar o estado do service worker usa vi.mock.
 */
type EstadoPwa = [boolean, (valor: boolean) => void];
type OpcoesRegistro = {
  onRegisteredSW?: (url: string, registro: ServiceWorkerRegistration | undefined) => void;
  onRegisterError?: (erro: unknown) => void;
};

export function useRegisterSW(_opcoes?: OpcoesRegistro) {
  const offlineReady: EstadoPwa = [false, () => {}];
  const needRefresh: EstadoPwa = [false, () => {}];
  return { offlineReady, needRefresh, updateServiceWorker: async () => {} };
}
