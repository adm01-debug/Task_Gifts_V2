import { useState, useEffect, useRef, createContext, useContext, ReactNode, useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useDeviceDetection } from "./useDeviceDetection";
import { logger } from "@/services/loggingService";
import { useGlobalMessage } from "@/components/GlobalMessageProvider";
import { limparHistoricoDeBusca } from "@/components/search/searchUtils";
import { limparCachesDoUsuario } from "@/lib/logoutCleanup";
import { mapAuthError } from "@/lib/errorMessages";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, displayName?: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const { showMessage } = useGlobalMessage();
  const queryClient = useQueryClient();
  const idAnterior = useRef<string | null>(null);

  // `profiles.last_access_at` alimenta o "último acesso" do painel do gestor e
  // o KPI de adesão do relatório de engajamento, mas nenhuma camada gravava a
  // coluna. A gravação é no servidor (now()) e no máximo 1x a cada 5 min.
  const acessoRegistrado = useRef(false);
  const registrarAcesso = useCallback(() => {
    if (acessoRegistrado.current) return;
    acessoRegistrado.current = true;
    try {
      supabase.rpc("registrar_meu_acesso").then(
        ({ error }) => {
          if (error) logger.apiError("registrar_meu_acesso", error, "useAuth");
        },
        (err: unknown) => logger.apiError("registrar_meu_acesso", err, "useAuth"),
      );
    } catch (err: unknown) {
      // Registro é acessório: cliente sem `rpc` (ou rollout antes da migration)
      // não pode derrubar o boot nem deixar o app no spinner.
      logger.apiError("registrar_meu_acesso", err, "useAuth");
    }
  }, []);

  // O cache do React Query nao carrega o id do usuario na chave (saldo, nivel,
  // lista de perfis). Sem limpar na troca de conta, quem entra depois no mesmo
  // navegador ve nome/coins do usuario anterior ate o staleTime.
  useEffect(() => {
    let mounted = true;

    const trocarIdentidade = (novoId: string | null) => {
      const anterior = idAnterior.current;
      idAnterior.current = novoId;
      if (anterior === null || anterior === novoId) return;
      // Conta diferente na mesma aba: o último acesso dela ainda não foi gravado.
      acessoRegistrado.current = false;
      queryClient.clear();
      try {
        localStorage.removeItem("global-search-history");
      } catch {
        // localStorage indisponivel (modo privado/iframe): nada a limpar
      }
    };

    // 1. Get initial session
    // Sem catch/finally, uma falha de rede no getSession deixava o app preso no
    // spinner para sempre: setLoading(false) só rodava no caminho feliz.
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (mounted) {
          idAnterior.current = session?.user?.id ?? null;
          setSession(session);
          setUser(session?.user ?? null);
          if (session?.user) registrarAcesso();
        }
      })
      .catch(() => {
        if (mounted) {
          setSession(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    // 2. Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (mounted) {
          trocarIdentidade(session?.user?.id ?? null);
          setSession(session);
          setUser(session?.user ?? null);
          setLoading(false);
          if (session?.user) registrarAcesso();
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [registrarAcesso]);

  const { registerDevice } = useDeviceDetection();

   const signIn = useCallback(async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      
      if (error) {
        showMessage(mapAuthError(error), "error", "Falha na Autenticação");
        return { error };
      }

      // Registrar dispositivo após login bem-sucedido
      if (data?.user) {
        registerDevice(data.user.id).catch((err: unknown) => logger.apiError('registerDevice', err, 'useAuth'));
      }
      
      return { error: null };
    } catch (err: unknown) {
      const error = err as Error;
      showMessage(mapAuthError(error), "error", "Erro Inesperado");
      return { error };
    }
   }, [registerDevice, showMessage]);

   const signUp = useCallback(async (email: string, password: string, displayName?: string) => {
    try {
      const redirectUrl = `${window.location.origin}/`;
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            display_name: displayName,
          },
        },
      });

      if (error) {
        showMessage(mapAuthError(error), "error", "Falha no Cadastro");
        return { error };
      }

      if (data?.user) {
        // Registrar dispositivo após cadastro bem-sucedido (auto-login dependendo da config)
        registerDevice(data.user.id).catch((err: unknown) => logger.apiError('registerDevice', err, 'useAuth'));
      }
      
      return { error: null };
    } catch (err: unknown) {
      const error = err as Error;
      showMessage(mapAuthError(error), "error", "Erro Inesperado");
      return { error };
    }
   }, [registerDevice, showMessage]);

   const signOut = useCallback(async () => {
     try {
       // Etapa 168: o historico de busca e por pessoa; ao sair, apaga o dela
       // (e a chave global antiga) para nao aparecer para quem entrar depois.
       limparHistoricoDeBusca(user?.id);
       await supabase.auth.signOut();
       // Anexo A25: dado autenticado em cache do Service Worker não sobrevive
       // ao logout; sem isso a próxima pessoa no mesmo navegador o veria.
       await limparCachesDoUsuario();
       // Clear local state if needed (most is handled by onAuthStateChange)
       window.location.href = "/auth"; // Force redirect to clear any sensitive state
     } catch (err: unknown) {
       logger.apiError('signOut', err, 'useAuth');
       // Fallback redirect
       window.location.href = "/auth";
     }
   }, [user?.id]);

  const valorDoContexto = useMemo(
    () => ({ user, session, loading, signIn, signUp, signOut }),
    [user, session, loading, signIn, signUp, signOut]
  );

  return (
    <AuthContext.Provider value={valorDoContexto}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
