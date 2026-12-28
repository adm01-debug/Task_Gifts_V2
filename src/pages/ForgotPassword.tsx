import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { useAuth } from "@/hooks/useAuth";
import { useForm } from "react-hook-form";
import { useFormTelemetry } from "@/hooks/useFormTelemetry";
import { zodResolver } from "@hookform/resolvers/zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Mail, CheckCircle2, Shield } from "lucide-react";
import { BackLink } from "@/components/navigation/BackLink";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/spinner";
import { forgotPasswordSchema } from "@/lib/validations";
import { comRegiaoPrincipal } from "@/components/navigation/comRegiaoPrincipal";

type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>;

function ForgotPassword() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && user) navigate("/", { replace: true });
  }, [user, authLoading, navigate]);

  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [sentEmail, setSentEmail] = useState("");

  const form = useForm<ForgotPasswordForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const telemetria = useFormTelemetry("forgot_password", {
    dirty: form.formState.isDirty,
  });

  const onSubmit = async (data: ForgotPasswordForm) => {
    setIsLoading(true);
    telemetria.iniciar("email");

    try {
      // A RPC registra o pedido e não informa se o e-mail tem conta,
      // para não permitir descobrir quem está cadastrado.
      const { error } = await supabase.rpc("request_password_reset_by_email", {
        p_email: data.email.trim(),
      });

      if (error) {
        if (error.message.includes("rate limit")) {
          toast.error("Muitas tentativas. aguarde alguns minutos.");
          return;
        }
        throw error;
      }

      telemetria.enviado();
      setEmailSent(true);
      setSentEmail(data.email);
      toast.success("Solicitação registrada!");
    } catch {
      telemetria.falhou("email");
      toast.error("Erro ao processar solicitação");
    } finally {
      setIsLoading(false);
    }
  };

  if (emailSent) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/20 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center space-y-4">
            <div className="mx-auto w-16 h-16 bg-success/10 rounded-full flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-success" />
            </div>
            <CardTitle as="h1" className="text-2xl">Solicitação Registrada!</CardTitle>
            <CardDescription className="text-base">
              Se existe uma conta com <strong>{sentEmail}</strong>, o pedido de redefinição de senha
              aguarda a aprovação do seu gestor.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert>
              <Shield className="h-4 w-4" />
              <AlertDescription>
                Quem libera a redefinição é o seu gestor. Assim que ele aprovar, você recebe um link
                válido por <strong>1 hora</strong>.
              </AlertDescription>
            </Alert>
            
            <div className="flex flex-col gap-2">
              <Button 
                variant="outline" 
                onClick={() => {
                  setEmailSent(false);
                  form.reset();
                }}
              >
                Enviar para outro email
              </Button>
              <BackLink to="/auth" label="login" className="w-full justify-center" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/20 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
            <Mail className="w-8 h-8 text-primary" />
          </div>
          <CardTitle as="h1" className="text-2xl">Esqueceu sua senha?</CardTitle>
          <CardDescription className="text-base">
            Digite seu email para pedir a redefinição. Por segurança, a liberação é feita pelo seu gestor.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="seu@email.com"
                        autoComplete="email"
                        disabled={isLoading}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Spinner className="w-4 h-4" />
                    Enviando…
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4 mr-2" />
                    Solicitar redefinição
                  </>
                )}
              </Button>

              <BackLink to="/auth" label="login" className="w-full justify-center" />
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

export default comRegiaoPrincipal(ForgotPassword);
