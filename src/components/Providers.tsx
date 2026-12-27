import { ReactNode, useEffect } from "react";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { registrarErroDeMutation, mensagemDeErroDeMutation } from "@/lib/erroDeMutation";
import { toast } from "sonner";
import { erroDeSessao, renovarSessaoApos401 } from "@/lib/sessaoExpirada";
import { escutarMudancas, publicarMudanca } from "@/lib/syncEntreAbas";
import { conectarOnlineManager } from "@/lib/conexaoOnline";
import { useRetomadaDoSegundoPlano } from "@/hooks/useRetomadaDoSegundoPlano";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { AchievementNotificationProvider } from "@/contexts/AchievementNotificationContext";
import { SoundSettingsProvider } from "@/contexts/SoundSettingsContext";
import { GamificationProvider } from "@/contexts/GamificationContext";
import { ThemeProvider } from "@/hooks/useTheme";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { IpAccessGuard } from "@/components/IpAccessGuard";
import { AccessibilityProvider, MotionProvider } from "@/components/accessibility";
import { RBACProvider } from "@/components/rbac/RBACProvider";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { GlobalMessageProvider } from "@/components/GlobalMessageProvider";
import { I18nProvider, useI18n } from "@/hooks/useI18n";
import { ThemeInjector } from "@/components/theme/ThemeInjector";
import { ReauthProvider } from "@/components/security/ReauthProvider";

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (erro, query) => {
      // Etapa 29: JWT vencido renova o token ou encerra a sessão.
      if (erroDeSessao(erro)) void renovarSessaoApos401();
      // Etapa 83: com dado em cache a tela não muda; sem aviso a pessoa lê
      // número velho achando que é o atual. Primeira carga já tem estado de erro.
      if (query.state.data !== undefined) {
        toast.error("Não foi possível atualizar os dados.", { id: "erro-atualizar-dados" });
      }
    },
  }),
  // Etapa 194: um ponto de instrumentacao cobre todas as mutations do app e
  // registra a falha no Sentry por rota, sem tocar nos toasts locais.
  // Etapa 86: quando a mutation nao tem `onError` proprio, este mesmo ponto
  // mostra o aviso — antes o usuario clicava e nada acontecia na falha.
  mutationCache: new MutationCache({
    onError: (erro, variaveis, contexto, mutation) => {
      registrarErroDeMutation(erro, variaveis, contexto, mutation);
      if (erroDeSessao(erro)) void renovarSessaoApos401();
      const mensagem = mensagemDeErroDeMutation(erro, mutation);
      // Id fixo: varias falhas seguidas viram um aviso so, nao uma pilha.
      if (mensagem) toast.error(mensagem, { id: "erro-mutation-global" });
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 30,
      refetchOnWindowFocus: false,
      // Anexo A19 / etapa 37: ao voltar online, refaz o que estava na tela,
      // mesmo dentro do staleTime (os eventos da queda nao sao reenviados). O
      // `onlineManager` e alimentado por `conectarOnlineManager` (abaixo).
      refetchOnReconnect: "always",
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

// Etapa 167: um unico ponto publica/escuta. O QueryCache global ve toda
// invalidacao de queryKey (inclusive as ~10 que mexem em ["profiles"]) sem
// precisar tocar em cada hook.
// Anexo A19: o Query precisa saber que a conexao caiu/voltou para que
// `refetchOnReconnect` funcione (o onlineManager nasce em `true` e fica parado).
conectarOnlineManager();

queryClient.getQueryCache().subscribe((evento) => {
  if (evento.type !== "updated") return;
  const acao = evento.action?.type;
  if (acao !== "invalidate" && acao !== "success") return;
  const chave = evento.query.queryKey;
  if (!Array.isArray(chave) || chave.length === 0) return;
  // Realtime ja cobre notificacoes e kudos; nao duplicar (2 refetches por aba).
  if (chave[0] === "notifications" || chave[0] === "kudos") return;
  // O listener de `storage` so roda em OUTRA aba, entao publicar aqui nao vira eco.
  publicarMudanca([chave.filter((parte) => typeof parte === "string")]);
});

/** Recebe dos outras abas o que mudou e refaz o fetch das mesmas chaves. */
function SincronizacaoEntreAbas() {
  // Etapa 171: ao voltar do segundo plano (celular/PWA) refaz notificacoes,
  // perfil e loja — o WebSocket pode ter caido e o dado estava velho.
  useRetomadaDoSegundoPlano();
  useEffect(() => {
    const pararSincronizacao = escutarMudancas((chaves) => {
      chaves.forEach((chave) => {
        if (chave[0] === "notifications" || chave[0] === "kudos") return;
        queryClient.invalidateQueries({ queryKey: chave });
      });
    });
    return pararSincronizacao;
  }, []);
  return null;
}

function I18nBridge({ children }: { children: ReactNode }) {
  const value = useI18n();
  return <I18nProvider value={value}>{children}</I18nProvider>;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <ErrorBoundary>
      {/*
        O MotionConfig precisa ficar DENTRO do AccessibilityProvider (senao o
        toggle "reduzir animacoes" nunca e lido) e no alto, para envolver tambem
        os avisos do GlobalMessageProvider.
      */}
      <AccessibilityProvider>
      <MotionProvider>
      <QueryClientProvider client={queryClient}>
        <SincronizacaoEntreAbas />
        <ThemeProvider>
          <GlobalMessageProvider>
              <SoundSettingsProvider>
                <IpAccessGuard>
                  <AuthProvider>
                    {/* RBAC global: sem isto, cada um dos 38 useRBAC() do app
                        fazia as proprias consultas de papel e permissao. */}
                    <RBACProvider>
                    {/* Pede a senha de novo antes de acoes sensiveis (ex.: desativar o 2FA). */}
                    <ReauthProvider>
                      <GamificationProvider>
                        <AchievementNotificationProvider>
                          <TooltipProvider>
                            <I18nBridge>
                              <ThemeInjector />
                              <Sonner />
                              {children}
                            </I18nBridge>
                          </TooltipProvider>
                        </AchievementNotificationProvider>
                      </GamificationProvider>
                    </ReauthProvider>
                    </RBACProvider>
                  </AuthProvider>
                </IpAccessGuard>
              </SoundSettingsProvider>
          </GlobalMessageProvider>
        </ThemeProvider>
      </QueryClientProvider>
      </MotionProvider>
      </AccessibilityProvider>
    </ErrorBoundary>
  );
}
