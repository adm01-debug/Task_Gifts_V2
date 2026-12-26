import { useId, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Mail, Lock, User, Eye, EyeOff, ArrowRight, AlertTriangle, Timer } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PasswordStrengthIndicator } from "@/components/PasswordStrengthIndicator";
import { TwoFactorVerify } from "@/components/auth/TwoFactorVerify";
import { Spinner } from "@/components/ui/spinner";
import { useI18nSeguro } from "@/hooks/useI18n";

type AuthView = "login" | "signup" | "2fa-verify";

interface AuthFormErrors {
  email?: string;
  password?: string;
  displayName?: string;
}

interface LoginFormProps {
  view: AuthView;
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  displayName: string;
  setDisplayName: (v: string) => void;
  showPassword: boolean;
  setShowPassword: (v: boolean) => void;
  errors: AuthFormErrors;
  setErrors: (v: AuthFormErrors) => void;
  loading: boolean;
  isLocked: boolean;
  failedAttempts: number;
  /** A RPC de bloqueio não respondeu: a tela avisa e o servidor decide o login. */
  lockoutIndisponivel?: boolean;
  formatRemainingTime: () => string;
  onSubmit: (e: React.FormEvent) => void;
  onVerify2FA: (code: string) => Promise<boolean>;
  onCancel2FA: () => void;
  verifying2FA: boolean;
}

export function AuthFormContent({
  view,
  email,
  setEmail,
  password,
  setPassword,
  displayName,
  setDisplayName,
  showPassword,
  setShowPassword,
  errors,
  setErrors,
  loading,
  isLocked,
  failedAttempts,
  lockoutIndisponivel,
  formatRemainingTime,
  onSubmit,
  onVerify2FA,
  onCancel2FA,
  verifying2FA,
}: LoginFormProps) {
  // Idioma do seletor: sem isso o rotulo e o botao do formulario ficavam
  // sempre em portugues mesmo com o app em en-US (etapa 90).
  const { t } = useI18nSeguro();
  const formRef = useRef<HTMLFormElement>(null);

  // Quem envia com Enter ou toca em "Entrar" e recebe erro precisa ser levado
  // ao campo errado: o aviso fica longe do campo e a pessoa nao sabe onde esta
  // o problema. Só quando a mensagem e nova (nao a cada tecla digitada).
  const errosChave = `${errors.displayName ?? ""}|${errors.email ?? ""}|${errors.password ?? ""}`;
  useEffect(() => {
    if (!errosChave.replace(/\|/g, "")) return;
    const campo = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    campo?.focus();
  }, [errosChave]);

  if (view === "2fa-verify") {
    return (
      <motion.div
        key="2fa-verify"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
        transition={{ duration: 0.2 }}
      >
        <TwoFactorVerify
          onVerify={onVerify2FA}
          onCancel={onCancel2FA}
          isLoading={verifying2FA}
        />
      </motion.div>
    );
  }

  return (
    <motion.form
      key={view}
      initial={{ opacity: 0, x: view === "login" ? -20 : 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: view === "login" ? 20 : -20 }}
      transition={{ duration: 0.2 }}
      onSubmit={onSubmit}
      aria-busy={loading}
      className="space-y-5"
      ref={formRef}
    >
      {view === "signup" && (
        <InputField
          label={t.auth.displayName}
          type="text"
          icon={<User className="w-5 h-5" />}
          value={displayName}
          onChange={setDisplayName}
          idAleatorio="auth-nome"
          placeholder="Seu nome no game"
          autoComplete="name"
          error={errors.displayName}
        />
      )}

      <InputField
        label={t.auth.email}
        type="email"
        icon={<Mail className="w-5 h-5" />}
        value={email}
        idAleatorio="auth-email-input"
        onChange={(v) => { setEmail(v); setErrors({ ...errors, email: undefined }); }}
        placeholder="seu@email.com"
        error={errors.email}
        autoComplete="email"
      />

      <div>
        <label htmlFor="auth-senha" className="text-sm font-medium text-muted-foreground mb-2 block">{t.auth.password}</label>
        <div className="relative">
          <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input
            id="auth-senha"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => { setPassword(e.target.value); setErrors({ ...errors, password: undefined }); }}
            placeholder="••••••••"
            autoComplete={view === "login" ? "current-password" : "new-password"}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "auth-senha-erro" : undefined}
            className={`w-full pl-12 pr-12 py-3 rounded-xl bg-muted/50 border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
              errors.password
                ? "border-destructive focus-visible:ring-destructive"
                : "border-border focus-visible:border-primary focus-visible:ring-ring"
            }`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-4 top-1/2 -translate-y-1/2 inline-flex min-h-6 min-w-6 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
          >
            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>
        {errors.password && <p id="auth-senha-erro" className="text-xs text-destructive mt-1" role="alert">{errors.password}</p>}
        {view === "signup" && <PasswordStrengthIndicator password={password} className="mt-3" />}
      </div>

      {view === "login" && (
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm text-primary hover:text-primary/80 transition-colors">
            {t.auth.forgotPassword}
          </Link>
        </div>
      )}

      {view === "login" && isLocked && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          <Alert variant="destructive" className="border-destructive/50 bg-destructive/10">
            <Timer className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              <span>Conta bloqueada após {failedAttempts} tentativas.</span>
              <span className="font-mono font-bold text-lg">{formatRemainingTime()}</span>
            </AlertDescription>
          </Alert>
        </motion.div>
      )}

      {view === "login" && !isLocked && failedAttempts >= 3 && failedAttempts < 5 && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          <Alert className="border-warning/40 bg-warning/10">
            <AlertTriangle className="h-4 w-4 text-warning-strong" />
            <AlertDescription className="text-warning-strong dark:text-warning-strong">
              Atenção: {5 - failedAttempts} tentativa(s) restante(s) antes do bloqueio temporário.
            </AlertDescription>
          </Alert>
        </motion.div>
      )}

      {view === "login" && !isLocked && lockoutIndisponivel && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          <Alert className="border-muted-foreground/30 bg-muted/40">
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            <AlertDescription className="text-muted-foreground">
              Não foi possível consultar o status de bloqueio agora. O login continua
              valendo — a senha é conferida pelo servidor.
            </AlertDescription>
          </Alert>
        </motion.div>
      )}

      <Button size="lg"
        type="submit"
        disabled={loading || (view === "login" && isLocked)}
         className="w-full text-base"
        variant="default"
      >
        {loading ? (
          <Spinner
            className="w-5 h-5"
            label={view === "login" ? "Entrando…" : "Criando conta…"}
          />
        ) : isLocked && view === "login" ? (
          <><Timer className="w-5 h-5 mr-2" />Aguarde {formatRemainingTime()}</>
        ) : (
          <>{view === "login" ? t.auth.login : t.auth.createAccount}<ArrowRight className="w-5 h-5 ml-2" /></>
        )}
      </Button>
    </motion.form>
  );
}

// Reusable input field
function InputField({
  label,
  type,
  icon,
  value,
  onChange,
  placeholder,
  error,
  autoComplete,
  idAleatorio,
}: {
  label: string;
  type: string;
  icon: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  error?: string;
  autoComplete?: string;
  idAleatorio?: string;
}) {
  const gerado = useId();
  const id = idAleatorio ?? gerado;
  const idErro = `${id}-erro`;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-muted-foreground mb-2 block">{label}</label>
      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</span>
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? idErro : undefined}
          className={`w-full pl-12 pr-4 py-3 rounded-xl bg-muted/50 border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
            error
              ? "border-destructive focus-visible:ring-destructive"
              : "border-border focus-visible:border-primary focus-visible:ring-ring"
          }`}
        />
      </div>
      {error && <p id={idErro} className="text-xs text-destructive mt-1" role="alert">{error}</p>}
    </div>
  );
}
