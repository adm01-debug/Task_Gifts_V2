import { useState, useEffect } from "react";
import { comRegiaoPrincipal } from "@/components/navigation/comRegiaoPrincipal";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { useFormTelemetry } from "@/hooks/useFormTelemetry";
import { zodResolver } from "@hookform/resolvers/zod";
import { supabase } from "@/integrations/supabase/client";
import { limparCachesDoUsuario } from "@/lib/logoutCleanup";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { logger } from "@/services/loggingService";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Lock, CheckCircle2, Eye, EyeOff, Shield, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PasswordStrengthIndicator } from "@/components/PasswordStrengthIndicator";
import { destinoAposRedefinirSenha } from "@/lib/redirecionamentoSeguro";
import { Spinner } from "@/components/ui/spinner";
import { resetPasswordSchema } from "@/lib/validations";

type ResetPasswordForm = z.infer<typeof resetPasswordSchema>;

function ResetPassword() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    // Only redirect if authenticated AND not in a recovery session
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const isRecovery = session?.user && (new URLSearchParams(window.location.hash.substring(1)).get("type") === "recovery" || session.user.recovery_sent_at);
      
      if (!authLoading && user && !isRecovery) {
        navigate("/", { replace: true });
      }
    };
    checkAuth();
  }, [user, authLoading, navigate]);

  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isValidToken, setIsValidToken] = useState<boolean | null>(null);
  const [isCheckingToken, setIsCheckingToken] = useState(true);
  // Link do gestor com destino: /reset-password?token=..&redirect=.. — depois
  // da senha nova a pessoa volta para a tela que estava tentando abrir.
  const [loginComDestino] = useState(() => {
    const destino = destinoAposRedefinirSenha(searchParams.toString() ? `?${searchParams.toString()}` : "", "");
    return destino ? `/auth?redirect=${encodeURIComponent(destino)}` : "/auth";
  });

  const form = useForm<ResetPasswordForm>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const password = form.watch("password");

  // Check if we have a valid session from the reset link
  useEffect(() => {
    const checkSession = async () => {
      try {
        // Link de redefinição entregue pelo gestor: /reset-password?token=<uuid>
        if (searchParams.get("token")) {
          setIsValidToken(true);
          return;
        }

        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          logger.apiError('getSession', error, 'ResetPassword');
          setIsValidToken(false);
          return;
        }

        // If we have a session with recovery type, the token is valid
        if (session?.user) {
          setIsValidToken(true);
        } else {
          // Check if there's a hash with access_token (from email link)
          const hashParams = new URLSearchParams(window.location.hash.substring(1));
          const accessToken = hashParams.get("access_token");
          const type = hashParams.get("type");

          if (accessToken && type === "recovery") {
            // Set the session from the recovery token
            const { error: sessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: hashParams.get("refresh_token") || "",
            });

            if (sessionError) {
              setIsValidToken(false);
            } else {
              setIsValidToken(true);
            }
          } else {
            setIsValidToken(false);
          }
        }
      } catch (err: unknown) {
        logger.apiError('Token check', err, 'ResetPassword');
        setIsValidToken(false);
      } finally {
        setIsCheckingToken(false);
      }
    };

    checkSession();
  }, [searchParams]);

  const telemetria = useFormTelemetry("reset_password", {
    dirty: form.formState.isDirty,
  });

  const onSubmit = async (data: ResetPasswordForm) => {
    setIsLoading(true);
    telemetria.iniciar("password");

    try {
      const resetToken = searchParams.get("token");

      if (resetToken) {
        const { data: result, error } = await supabase.rpc("reset_password_with_token", {
          p_token: resetToken,
          p_password: data.password,
        });

        const res = result as { success: boolean; error?: string } | null;
        if (error || !res?.success) {
          toast.error(res?.error || "Link inválido ou expirado. Peça um novo ao seu gestor.");
          setIsValidToken(false);
          return;
        }

        telemetria.enviado();
        setIsSuccess(true);
        toast.success("Senha redefinida com sucesso!");
        setTimeout(() => navigate(loginComDestino), 3000);
        return;
      }

      const { error } = await supabase.auth.updateUser({
        password: data.password,
      });

      if (error) {
        if (error.message.includes("same as")) {
          toast.error("A nova senha não pode ser igual à anterior");
        } else if (error.message.includes("weak")) {
          toast.error("Senha muito fraca. Use uma combinação mais forte.");
        } else {
          toast.error("Erro ao redefinir senha: " + error.message);
        }
        return;
      }

      telemetria.enviado();
      setIsSuccess(true);
      toast.success("Senha redefinida com sucesso!");
      
      // Sign out and redirect to login after 3 seconds
      setTimeout(async () => {
        await supabase.auth.signOut();
        // Anexo A25: senha trocada encerra a sessao; os caches de dado
        // autenticado do Service Worker tambem precisam ser esquecidos.
        await limparCachesDoUsuario();
        navigate(loginComDestino);
      }, 3000);
    } catch {
      telemetria.falhou("password");
      toast.error("Erro ao redefinir senha");
    } finally {
      setIsLoading(false);
    }
  };

  // Loading state
  if (isCheckingToken) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/20 p-4">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Spinner className="w-8 h-8 text-primary mb-4" />
            <p className="text-muted-foreground">Verificando link...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Invalid or expired token
  if (isValidToken === false) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/20 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center space-y-4">
            <div className="mx-auto w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center">
              <XCircle className="w-8 h-8 text-destructive" />
            </div>
            <CardTitle as="h1" className="text-2xl">Link inválido ou expirado</CardTitle>
            <CardDescription className="text-base">
              O link de redefinição de senha não é válido ou expirou. Links expiram após 1 hora.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert variant="destructive">
              <Shield className="h-4 w-4" />
              <AlertDescription>
                Por segurança, solicite um novo link de redefinição.
              </AlertDescription>
            </Alert>
            
            <div className="flex flex-col gap-2">
              <Link to="/forgot-password">
                <Button className="w-full">
                  Solicitar novo link
                </Button>
              </Link>
              <Link to={loginComDestino}>
                <Button variant="ghost" className="w-full">
                  Voltar ao login
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Success state
  if (isSuccess) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/20 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center space-y-4">
            <div className="mx-auto w-16 h-16 bg-success/10 rounded-full flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-success" />
            </div>
            <CardTitle as="h1" className="text-2xl">Senha Redefinida!</CardTitle>
            <CardDescription className="text-base">
              Sua senha foi alterada com sucesso. Você será redirecionado para o login...
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert>
              <Shield className="h-4 w-4" />
              <AlertDescription>
                Por segurança, todas as suas outras sessões foram encerradas.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Reset password form
  return (
    <div className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/20 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
            <Lock className="w-8 h-8 text-primary" />
          </div>
          <CardTitle as="h1" className="text-2xl">Criar nova senha</CardTitle>
          <CardDescription className="text-base">
            Escolha uma senha forte e única para sua conta.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nova senha</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder="••••••••"
                          autoComplete="new-password"
                          disabled={isLoading}
                          {...field}
                        />
                        <IconButton
                          type="button"
                          variant="ghost"
                          label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                          tooltipSide="left"
                          className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                          onClick={() => setShowPassword(!showPassword)}
                          icon={
                            showPassword ? (
                              <EyeOff className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <Eye className="h-4 w-4 text-muted-foreground" />
                            )
                          }
                        />
                      </div>
                    </FormControl>
                    <PasswordStrengthIndicator password={password} />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirmar nova senha</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type={showConfirmPassword ? "text" : "password"}
                          placeholder="••••••••"
                          autoComplete="new-password"
                          disabled={isLoading}
                          {...field}
                        />
                        <IconButton
                          type="button"
                          variant="ghost"
                          label={showConfirmPassword ? "Ocultar confirmacao de senha" : "Mostrar confirmacao de senha"}
                          tooltipSide="left"
                          className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          icon={
                            showConfirmPassword ? (
                              <EyeOff className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <Eye className="h-4 w-4 text-muted-foreground" />
                            )
                          }
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Alert>
                <Shield className="h-4 w-4" />
                <AlertDescription className="text-sm">
                  Use 8+ caracteres com maiúsculas, minúsculas, números e símbolos.
                </AlertDescription>
              </Alert>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Spinner className="w-4 h-4" />
                    Redefinindo...
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 mr-2" />
                    Redefinir senha
                  </>
                )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

export default comRegiaoPrincipal(ResetPassword);
