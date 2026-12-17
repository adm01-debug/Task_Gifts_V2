import { useState, useCallback, createContext, useContext, useMemo, ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useTwoFactor } from "@/hooks/useTwoFactor";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Shield, Lock, AlertTriangle } from "lucide-react";
import { logger } from "@/services/loggingService";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/spinner";

interface ReauthContextType {
  requireReauth: (action: string, onSuccess: () => void | Promise<void>) => void;
  isReauthenticating: boolean;
}

const ReauthContext = createContext<ReauthContextType | undefined>(undefined);

/**
 * Sem o provider montado, a acao nao pode ficar sem saida (o botao
 * "desativar" simplesmente nao faria nada): roda direto, como antes.
 */
const SEM_PROVIDER: ReauthContextType = {
  requireReauth: (_action, onSuccess) => {
    void onSuccess();
  },
  isReauthenticating: false,
};

export function useReauth() {
  return useContext(ReauthContext) ?? SEM_PROVIDER;
}

/** Quanto tempo a identidade confirmada vale antes de pedir senha de novo. */
export const JANELA_REAUTH_MS = 5 * 60 * 1000;

/** Chave por acao: confirmar o 2FA nao libera excluir uma quest. */
const chaveDaAcao = (action: string) => `reauth:${action}`;

function lerUltimaConfirmacao(action: string): number {
  try {
    const valor = Number(window.sessionStorage.getItem(chaveDaAcao(action)));
    return Number.isFinite(valor) ? valor : 0;
  } catch {
    return 0;
  }
}

function gravarConfirmacao(action: string) {
  try {
    window.sessionStorage.setItem(chaveDaAcao(action), String(Date.now()));
  } catch {
    // sessionStorage bloqueado: a janela simplesmente nao vale.
  }
}

interface ReauthProviderProps {
  children: ReactNode;
}

export function ReauthProvider({ children }: ReauthProviderProps) {
  const { user } = useAuth();
  const { isEnabled: is2FAEnabled, verifyToken } = useTwoFactor();
  
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [action, setAction] = useState("");
  const [password, setPassword] = useState("");
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [step, setStep] = useState<"password" | "2fa">("password");
  const [error, setError] = useState("");
  const [pendingCallback, setPendingCallback] = useState<(() => void | Promise<void>) | null>(null);

  const reset = useCallback(() => {
    setPassword("");
    setTwoFactorCode("");
    setStep("password");
    setError("");
    setIsLoading(false);
    setPendingCallback(null);
    setAction("");
  }, []);

  const requireReauth = useCallback((actionName: string, onSuccess: () => void | Promise<void>) => {
    // Janela de cortesia: numa sequencia de acoes sensiveis (ex.: excluir tres
    // itens) nao pede a senha a cada uma.
    const desde = lerUltimaConfirmacao(actionName);
    if (desde && Date.now() - desde < JANELA_REAUTH_MS) {
      void onSuccess();
      return;
    }
    setAction(actionName);
    setPendingCallback(() => onSuccess);
    setIsOpen(true);
  }, []);

  const handlePasswordVerify = async () => {
    if (!user?.email) return;
    
    setIsLoading(true);
    setError("");

    try {
      // Re-authenticate with password
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password,
      });

      if (authError) {
        setError("Senha incorreta");
        setIsLoading(false);
        return;
      }

      // If 2FA is enabled, go to 2FA step
      if (is2FAEnabled) {
        setStep("2fa");
        setIsLoading(false);
        return;
      }

      // Success - execute callback
      await executeCallback();
    } catch (err: unknown) {
      logger.apiError('Password verification', err, 'ReauthProvider');
      setError("Erro ao verificar senha");
      setIsLoading(false);
    }
  };

  const handleTwoFactorVerify = async () => {
    if (!user?.id) return;
    
    setIsLoading(true);
    setError("");

    try {
      const isValid = await verifyToken({ userId: user.id, token: twoFactorCode });

      if (!isValid) {
        setError("Código 2FA inválido");
        setIsLoading(false);
        return;
      }

      // Success - execute callback
      await executeCallback();
    } catch (err: unknown) {
      logger.apiError('2FA verification', err, 'ReauthProvider');
      setError("Erro ao verificar código 2FA");
      setIsLoading(false);
    }
  };

  const executeCallback = async () => {
    try {
      if (pendingCallback) {
        await pendingCallback();
      }
      if (action) gravarConfirmacao(action);
      toast.success("Ação autorizada com sucesso");
      setIsOpen(false);
      reset();
    } catch (err: unknown) {
      logger.apiError('Callback execution', err, 'ReauthProvider');
      setError("Erro ao executar ação");
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    reset();
  };

  const valor = useMemo(
    () => ({ requireReauth, isReauthenticating: isLoading }),
    [requireReauth, isLoading],
  );

  return (
    <ReauthContext.Provider value={valor}>
      {children}
      
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              Confirmação de segurança
            </DialogTitle>
            <DialogDescription>
              Para {action}, confirme sua identidade.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-4">
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Esta é uma ação sensível. Por segurança, confirme sua identidade.
              </AlertDescription>
            </Alert>

            {step === "password" ? (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="reauth-provider-1">Senha atual</Label>
                  <Input id="reauth-provider-1"
                    type="password"
                    placeholder="Digite sua senha"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handlePasswordVerify()}
                    autoFocus
                  />
                </div>

                {error && (
                  <p className="text-sm text-destructive">{error}</p>
                )}

                <div className="flex gap-2">
                  <Button variant="outline" onClick={handleClose} className="flex-1">
                    Cancelar
                  </Button>
                  <Button 
                    onClick={handlePasswordVerify} 
                    disabled={isLoading || !password}
                    className="flex-1"
                  >
                    {isLoading ? (
                      <Spinner className="w-4 h-4" />
                    ) : (
                      <Lock className="w-4 h-4 mr-2" />
                    )}
                    Verificar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="reauth-provider-2">Código 2FA</Label>
                  <Input id="reauth-provider-2"
                    type="text"
                    placeholder="000000"
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    onKeyDown={(e) => e.key === "Enter" && handleTwoFactorVerify()}
                    maxLength={6}
                    autoFocus
                  />
                </div>

                {error && (
                  <p className="text-sm text-destructive">{error}</p>
                )}

                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setStep("password")} className="flex-1">
                    Voltar
                  </Button>
                  <Button 
                    onClick={handleTwoFactorVerify} 
                    disabled={isLoading || twoFactorCode.length !== 6}
                    className="flex-1"
                  >
                    {isLoading ? (
                      <Spinner className="w-4 h-4" />
                    ) : (
                      <Shield className="w-4 h-4 mr-2" />
                    )}
                    Confirmar
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </ReauthContext.Provider>
  );
}
