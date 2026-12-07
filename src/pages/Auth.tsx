import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Gift } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLoginLockout } from "@/hooks/useLoginLockout";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { invokeEdgeSafe } from "@/lib/requestId";
import { isFunctionDeployed } from "@/lib/edgeAvailability";
import { logger } from "@/services/loggingService";

import { twoFactorService } from "@/services/twoFactorService";
import { aguardandoSegundoFator, iniciarVerificacao, limparPendencia, loginPendente, marcarPendente } from "@/lib/pendingTwoFactor";
import { CHAVE_DESTINO_POS_LOGIN, destinoPosLogin, destinoSeguro } from "@/lib/redirecionamentoSeguro";
import { getErrorMessage, mapAuthError } from "@/lib/errorMessages";
import { lovable } from "@/integrations/lovable/index";
import { loginSchema, signupSchema, checkPasswordLeaked, tentativasRestantes } from "@/lib/authValidations";
import { IpCheckingScreen, IpBlockedScreen, AuthLoadingScreen } from "@/components/auth/AuthScreens";
import { AuthBranding, AuthBackground } from "@/components/auth/AuthBranding";
import { AuthFormContent } from "@/components/auth/AuthFormContent";
import { GoogleOAuthButton } from "@/components/auth/GoogleOAuthButton";
import { PasskeyLogin } from "@/components/auth/PasskeyLogin";

type AuthView = "login" | "signup" | "2fa-verify";

interface IpVerificationResult {
  allowed: boolean;
  ip: string;
  reason: string;
  message: string;
}

const Auth = () => {
  const [view, setView] = useState<AuthView>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; displayName?: string }>({});
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [verifying2FA, setVerifying2FA] = useState(false);
  const [isCheckingIp, setIsCheckingIp] = useState(true);
  const [isIpAllowed, setIsIpAllowed] = useState<boolean | null>(null);
  const [ipInfo, setIpInfo] = useState<IpVerificationResult | null>(null);

  const { signIn, signUp, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { isLocked, failedAttempts, checkLockout, logFailedAttempt, resetAttempts, formatRemainingTime } = useLoginLockout(email);

  const checkIpAccess = async () => {
    // Allowlist: não chama a rede se verify-ip não está na lista de deployadas.
    if (!isFunctionDeployed("verify-ip")) {
      setIsIpAllowed(true);
      setIsCheckingIp(false);
      return;
    }

    setIsCheckingIp(true);
    try {
      const { data, error: fnError, requestId } = await invokeEdgeSafe<IpVerificationResult>('verify-ip');
      if (fnError || !data) {
        logger.apiError(
          `verifyIP (requestId=${requestId})`,
          new Error(fnError?.message ?? 'Resposta vazia do verificador de IP'),
          'Auth',
        );
        setIsIpAllowed(true);
        return;
      }
      const result = data;
      setIpInfo(result);
      setIsIpAllowed(result.allowed);
      if (!result.allowed) toast.error('Acesso bloqueado: IP não autorizado');
    } catch (err: unknown) {
      logger.apiError('IP check', err, 'Auth');
      setIsIpAllowed(true);
    } finally {
      setIsCheckingIp(false);
    }
  };

  useEffect(() => {
    const handleAuthCallback = async () => {
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');
      if (accessToken && refreshToken) {
        try {
          const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
          if (error) {
            logger.apiError('setSession callback', error, 'Auth');
            toast.error('Erro ao processar autenticação. Tente novamente.');
          } else {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        } catch (err: unknown) {
          logger.apiError('Auth callback', err, 'Auth');
        }
      }
    };
    handleAuthCallback();
    checkIpAccess();
  }, []);

  // Retoma a tela do segundo fator quando o Auth remonta no meio do fluxo
  // (o signOut do login pendente derruba a sessão e faz o App remontar /auth).
  useEffect(() => {
    const pendente = loginPendente();
    if (pendente) {
      setPendingUserId(pendente.userId);
      setEmail(pendente.email);
      setPassword(pendente.senha);
      setView("2fa-verify");
    }
  }, []);

  useEffect(() => {
    // Enquanto o segundo fator não foi resolvido, a sessão recém-criada não
    // vale como login: redirecionar aqui jogaria o usuário para dentro do app
    // sem o código.
    if (!authLoading && user && !aguardandoSegundoFator()) {
      const redirect = destinoSeguro(new URLSearchParams(window.location.search).get("redirect"));
      navigate(redirect, { replace: true });
    }
  }, [user, authLoading, navigate]);

  // Gate screens
  if (isCheckingIp) return <IpCheckingScreen />;
  if (isIpAllowed === false) return <IpBlockedScreen ipInfo={ipInfo} onRetry={checkIpAccess} />;
  if (authLoading || (user && !aguardandoSegundoFator())) return <AuthLoadingScreen />;

  const validateForm = () => {
    const newErrors: typeof errors = {};
    if (view === "login") {
      const r = loginSchema.safeParse({ email, password });
      if (!r.success) r.error.issues.forEach((e) => {
        if (e.path[0] === "email") newErrors.email = e.message;
        if (e.path[0] === "password") newErrors.password = e.message;
      });
    } else {
      const r = signupSchema.safeParse({ email, password, displayName: displayName || undefined });
      if (!r.success) r.error.issues.forEach((e) => {
        if (e.path[0] === "email") newErrors.email = e.message;
        if (e.path[0] === "password") newErrors.password = e.message;
        if (e.path[0] === "displayName") newErrors.displayName = e.message;
      });
    }
    setErrors(newErrors);
    const primeiro = (["email", "password", "displayName"] as const).find((campo) => newErrors[campo]);
    if (primeiro) {
      // Etapa 123: quem envia vê o foco pousar no campo que precisa de correção.
      const alvo = primeiro === "email" ? "auth-email-input" : primeiro === "password" ? "auth-senha" : "auth-nome";
      window.setTimeout(() => document.getElementById(alvo)?.focus(), 0);
    }
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    if (view === "login") {
      const lockoutStatus = await checkLockout();
      if (lockoutStatus?.is_locked) {
        toast.error(`Conta bloqueada. tente em ${Math.ceil(lockoutStatus.remaining_seconds / 60)} min.`);
        return;
      }
    }
    setLoading(true);
    try {
      if (view === "login") {
        // Antes do login: a sessão nasce em signInWithPassword e, sem esta
        // marca, o guard de App.tsx navega para "/" antes de sabermos se há 2FA.
        iniciarVerificacao();
        const { error, data } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          const lr = await logFailedAttempt(error.message);
          if (error.message.includes("Invalid login credentials")) {
            const aviso = lr?.is_locked
              ? `Conta bloqueada por ${Math.ceil(lr.remaining_seconds / 60)} min.`
              : lr && lr.failed_attempts >= 3
                ? (tentativasRestantes(lr) === null
                    ? "Credenciais incorretas."
                    : `Credenciais incorretas. ${tentativasRestantes(lr)} tentativa(s) restante(s).`)
                : "Email ou senha incorretos.";
            setErrors({ password: aviso });
            window.setTimeout(() => document.getElementById("auth-senha")?.focus(), 0);
            toast.error("Não foi possível entrar.", { description: aviso, duration: Infinity, closeButton: true });
          } else toast.error(mapAuthError(error));
          limparPendencia();
        } else if (data.user) {
          await resetAttempts();
          const is2FA = await twoFactorService.isTwoFactorEnabled(data.user.id);
          if (is2FA) {
            // Marcar ANTES do signOut: o remonte do Auth lê daqui para voltar
            // à tela do código em vez de começar do formulário de senha.
            marcarPendente({ userId: data.user.id, email, senha: password });
            setPendingUserId(data.user.id);
            setView("2fa-verify");
            await supabase.auth.signOut();
          } else {
            limparPendencia();
            toast.success("Bem-vindo de volta! 🎮");
            navigate(destinoPosLogin(window.location.search), { replace: true });
          }
        }
      } else {
        if (view === "signup") {
          const leaked = await checkPasswordLeaked(password);
          if (leaked.isLeaked) {
            toast.error(
              leaked.occurrences > 100
                ? "Senha comprometida e muito utilizada. Escolha outra."
                : "Esta senha apareceu em vazamentos de dados. Escolha outra."
            );
            setLoading(false);
            return;
          }
        }
        const { error } = await signUp(email, password, displayName || undefined);
        if (error) {
          toast.error(mapAuthError(error));
        } else {
          toast.success("Conta criada! vamos jogar! 🚀");
          navigate(destinoPosLogin(window.location.search), { replace: true });
        }
      }
    } catch (err: unknown) {
      logger.apiError('Auth submit', err, 'Auth');
      toast.error("Algo deu errado. tentar novamente.");
    } finally {
      setLoading(false);
    }
  };

  const handle2FAVerify = async (code: string): Promise<boolean> => {
    if (!pendingUserId) return false;
    const pendente = loginPendente();
    // A verificação lê `user_two_factor` sob RLS (`auth.uid() = user_id`), então
    // precisa de sessão viva. Sem a credencial em memória não há como reabri-la:
    // refazer o login inteiro é o único caminho — e lá o 2FA é exigido de novo.
    if (!pendente || pendente.userId !== pendingUserId) {
      toast.error("Verificação expirada. Entre novamente.");
      handleCancel2FA();
      return false;
    }
    setVerifying2FA(true);
    try {
      // Reabre a sessão antes de verificar. O login pendente faz `signOut`, e
      // sem sessão a query devolve 0 linhas SEM erro: o gate antigo liberava
      // qualquer código (`padraoSem2FA = "liberar"`).
      const { error: erroSessao } = await signIn(pendente.email, pendente.senha);
      if (erroSessao) {
        toast.error("Verificação expirada. Entre novamente.");
        handleCancel2FA();
        return false;
      }
      // `negar`: já sabemos que o usuário tem 2FA ativo; se a linha não puder
      // ser lida agora, recusa em vez de liberar.
      const isValid = await twoFactorService.verifyToken(pendingUserId, code, "negar");
      if (isValid) {
        limparPendencia();
        toast.success("Bem-vindo de volta! 🎮");
        navigate(destinoPosLogin(window.location.search), { replace: true });
        return true;
      }
      // Código errado: a sessão reaberta acima não pode sobreviver, senão o
      // usuário ficaria autenticado sem ter passado pelo segundo fator.
      await supabase.auth.signOut();
      return false;
    } catch (err: unknown) {
      logger.apiError('2FA verification', err, 'Auth');
      await supabase.auth.signOut().catch(() => { /* já sem sessão */ });
      return false;
    } finally {
      setVerifying2FA(false);
    }
  };

  const handleCancel2FA = () => {
    limparPendencia();
    setPendingUserId(null);
    setView("login");
    setPassword("");
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    try {
      // O OAuth volta para o origin, sem `?redirect=`: guarda o destino para o App ler.
      // Caminho completo (com ? e #) para nao perder filtro/aba do deep link.
      const destino = destinoSeguro(new URLSearchParams(window.location.search).get("redirect"), "");
      try {
        if (destino) sessionStorage.setItem(CHAVE_DESTINO_POS_LOGIN, destino);
        else sessionStorage.removeItem(CHAVE_DESTINO_POS_LOGIN);
      } catch { /* sessionStorage indispon?vel: cai no destino padr?o */ }
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
      if (result.error) { toast.error("Erro ao fazer login com Google"); logger.apiError("Google OAuth", result.error, "Auth"); }
    } catch (err: unknown) {
      logger.apiError("Google OAuth", err, "Auth");
      toast.error("Erro ao fazer login com Google");
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex bg-background relative overflow-hidden">
      <AuthBackground />
      <AuthBranding />

      {/* Right side - Form */}
      <div className="flex-1 flex items-center justify-center p-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md"
        >
          <div className="glass rounded-3xl p-8 border border-border">
            {/* Mobile logo */}
            <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                <Gift className="w-6 h-6 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold">Task Gifts</span>
            </div>

            {/* Tabs */}
            {view !== "2fa-verify" && (
              <div className="flex gap-1 p-1 rounded-xl bg-muted/50 mb-8">
                {["Login", "Cadastro"].map((tab, i) => (
                  <button
                    key={tab}
                    onClick={() => setView(i === 0 ? "login" : "signup")}
                    className={`flex-1 py-2.5 rounded-lg font-medium text-sm transition-all duration-200 ${
                      (i === 0 ? view === "login" : view === "signup")
                        ? "bg-primary text-primary-foreground dark:text-background shadow-lg"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            )}

            <AnimatePresence mode="wait">
              <AuthFormContent
                view={view}
                email={email}
                setEmail={setEmail}
                password={password}
                setPassword={setPassword}
                displayName={displayName}
                setDisplayName={setDisplayName}
                showPassword={showPassword}
                setShowPassword={setShowPassword}
                errors={errors}
                setErrors={setErrors}
                loading={loading}
                isLocked={isLocked}
                failedAttempts={failedAttempts}
                formatRemainingTime={formatRemainingTime}
                onSubmit={handleSubmit}
                onVerify2FA={handle2FAVerify}
                onCancel2FA={handleCancel2FA}
                verifying2FA={verifying2FA}
              />
            </AnimatePresence>

            {view !== "2fa-verify" && (
                          <>
                            {/* O broker do Google (~oauth/initiate) so existe no host da Lovable;
                                no site publicado o rewrite devolve o index.html. Mesmo padrao do
                                passkey: o botao so aparece quando o login Google esta publicado. */}
                            {isFunctionDeployed("oauth-google") && (
                              <GoogleOAuthButton loading={googleLoading} onClick={handleGoogleLogin} />
                            )}
                            {/* Login por passkey só aparece quando a edge function está publicada
                                (VITE_DEPLOYED_EDGE_FUNCTIONS), evitando botão morto em produção. */}
                            {view === "login" && isFunctionDeployed("passkey-auth") && (
                              <PasskeyLogin defaultEmail={email} onSuccess={() => navigate(destinoPosLogin(window.location.search), { replace: true })} />
                            )}
                          </>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Auth;
