import { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { AchievementNotificationProvider } from "@/contexts/AchievementNotificationContext";
import { SoundSettingsProvider } from "@/contexts/SoundSettingsContext";
import { GamificationProvider } from "@/contexts/GamificationContext";
import { ThemeProvider } from "@/hooks/useTheme";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { IpAccessGuard } from "@/components/IpAccessGuard";
import { AccessibilityProvider } from "@/components/accessibility";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { GlobalMessageProvider } from "@/components/GlobalMessageProvider";
import { I18nProvider, useI18n } from "@/hooks/useI18n";
import { ThemeInjector } from "@/components/theme/ThemeInjector";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 30,
      refetchOnWindowFocus: false,
      // O default do TanStack Query é 3 tentativas para QUALQUER erro: sessão
      // expirada, RLS negando (42501) ou linha inexistente (PGRST116) viravam
      // 4 requisições e 3x o tempo até a tela mostrar o erro.
      retry: (tentativas, erro) => {
        const codigo = (erro as { code?: string } | null)?.code ?? "";
        const status = (erro as { status?: number } | null)?.status ?? 0;
        if (["42501", "PGRST301", "PGRST116", "23505"].includes(codigo)) return false;
        if ([400, 401, 403, 404, 409, 422, 429].includes(status)) return false;
        return tentativas < 2;
      },
    },
  },
});

interface ProvidersProps {
  children: ReactNode;
}

function I18nBridge({ children }: { children: ReactNode }) {
  const value = useI18n();
  return <I18nProvider value={value}>{children}</I18nProvider>;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <GlobalMessageProvider>
            <AccessibilityProvider>
              <SoundSettingsProvider>
                <IpAccessGuard>
                  <AuthProvider>
                    <GamificationProvider>
                      <AchievementNotificationProvider>
                        <TooltipProvider>
                          {/* O CSS já respeita prefers-reduced-motion, mas o
                              framer-motion anima por JS (escreve transform/opacity
                              no style do elemento) e passa por cima da media
                              query. reducedMotion="user" faz a biblioteca inteira
                              obedecer à preferência do sistema. */}
                          <MotionConfig reducedMotion="user">
                          <I18nBridge>
                            <ThemeInjector />
                            <Toaster />
                            <Sonner />
                            {children}
                          </I18nBridge>
                          </MotionConfig>
                        </TooltipProvider>
                      </AchievementNotificationProvider>
                    </GamificationProvider>
                  </AuthProvider>
                </IpAccessGuard>
              </SoundSettingsProvider>
            </AccessibilityProvider>
          </GlobalMessageProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
