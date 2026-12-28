import { ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useTwoFactor } from "@/hooks/useTwoFactor";
import { TwoFactorVerify } from "@/components/auth/TwoFactorVerify";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/services/loggingService";
import { toast } from "@/components/ui/sonner";
import { ErrorState } from "@/components/ui/error-state";
import { Button } from "@/components/ui/button";
import { AppShellSkeleton } from "@/components/navigation/AppShellSkeleton";
import { IndicadorAtrasado } from "@/components/navigation/IndicadorAtrasado";

/**
 * Porta do segundo fator no app já aberto.
 *
 * O login por senha (`Auth.tsx`) já pede o código antes de entrar. Este gate
 * cobre o caso que sobrava: a sessão existe, mas o servidor ainda não registrou
 * o código para ela — seja porque a liberação de 12h expirou, seja porque a
 * sessão nasceu fora da tela (API com a chave publicável). Sem isto o usuário
 * veria só "verificação em duas etapas necessária" ao tentar resgatar ou salvar.
 *
 * Conta sem fator inscrito passa direto: `session_verified` vem `true`.
 *
 * Falha fechado: sem a resposta do servidor (carregando, erro ou offline)
 * nenhuma tela protegida renderiza.
 */
export function SegundoFatorGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { settings, isError, isPaused, refetch, verifyToken, isVerifyingToken } = useTwoFactor();

  if (!user) return <>{children}</>;

  const verificar = async (codigo: string): Promise<boolean> => {
    // "negar": se a linha do 2FA não puder ser lida agora, recusa em vez de
    // liberar. Código de recuperação também serve (a RPC aceita os dois).
    const ok = await verifyToken({ userId: user.id, token: codigo, padraoSem2FA: "negar" });
    if (ok) toast.success("Sessão verificada.");
    return ok;
  };

  const sair = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err: unknown) {
      logger.apiError("signOut no gate do 2FA", err, "SegundoFatorGate");
    }
  };

  if (!settings) {
    // `null` é o servidor respondendo sem o estado da conta: também é falha.
    if (!isError && !isPaused && settings !== null) {
      return (
        <IndicadorAtrasado>
          <AppShellSkeleton />
        </IndicadorAtrasado>
      );
    }
    return (
      <ErrorState
        variant={isPaused ? "offline" : "error"}
        title="Não foi possível confirmar sua sessão"
        description="Precisamos checar a verificação em duas etapas antes de abrir esta tela. Confira a conexão e tente de novo."
        onRetry={() => { void refetch(); }}
        retryLabel="Tentar de novo"
      >
        <Button variant="ghost" className="mt-2" onClick={sair}>Sair</Button>
      </ErrorState>
    );
  }

  if (!(settings.is_enabled && settings.session_verified === false)) return <>{children}</>;

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <p className="text-center text-sm text-muted-foreground">
          Sua conta usa verificação em duas etapas. Confirme o código para continuar de onde parou.
        </p>
        <TwoFactorVerify onVerify={verificar} onCancel={sair} isLoading={isVerifyingToken} />
      </div>
    </div>
  );
}
