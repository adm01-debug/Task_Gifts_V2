import { useState, useEffect, ReactNode } from "react";
import { motion } from "framer-motion";
import { Globe } from "lucide-react";
import { ErrorState } from "@/components/ui/error-state";
import { supabase } from "@/integrations/supabase/client";
import { invokeEdgeSafe } from "@/lib/requestId";
import { isFunctionDeployed } from "@/lib/edgeAvailability";
import { logger } from "@/services/loggingService";

interface IpAccessGuardProps {
  children: ReactNode;
}

interface IpVerificationResult {
  allowed: boolean;
  ip: string;
  reason: string;
  message: string;
}

export function IpAccessGuard({ children }: IpAccessGuardProps) {
  const [isChecking, setIsChecking] = useState(true);
  const [isAllowed, setIsAllowed] = useState<boolean | null>(null);
  const [ipInfo, setIpInfo] = useState<IpVerificationResult | null>(null);

  const checkIpAccess = async () => {
    // Allowlist: não chama a rede se verify-ip não está na lista de deployadas.
    if (!isFunctionDeployed("verify-ip")) {
      setIsAllowed(true);
      setIsChecking(false);
      return;
    }

    setIsChecking(true);
    
    try {
      const { data, error: fnError, requestId } = await invokeEdgeSafe<IpVerificationResult>('verify-ip');

      if (fnError || !data) {
        logger.apiError(
          `verifyIP (requestId=${requestId})`,
          new Error(fnError?.message ?? 'Resposta vazia do verificador de IP'),
          'IpAccessGuard',
        );
        // Fail open: indisponibilidade do verificador não pode travar o acesso.
        setIsAllowed(true);
        return;
      }

      const result = data;
      setIpInfo(result);
      setIsAllowed(result.allowed);
      
    } catch (err: unknown) {
      logger.apiError('IP check', err, 'IpAccessGuard');
      // On error, allow access (fail open)
      setIsAllowed(true);
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    checkIpAccess();
  }, []);

  // Loading state
  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <div className="relative">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
              <Globe className="w-8 h-8 text-primary animate-pulse" />
            </div>
            <motion.div
              className="absolute inset-0 w-16 h-16 mx-auto rounded-full border-2 border-primary/30"
              animate={{ scale: [1, 1.2, 1], opacity: [1, 0, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
          </div>
          <h2 className="text-lg font-semibold text-foreground mb-2">Verificando acesso...</h2>
          <p className="text-sm text-muted-foreground">Validando seu endereço IP</p>
        </motion.div>
      </div>
    );
  }

  // Access denied
  if (isAllowed === false) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <ErrorState
          variant="forbidden"
          title="Acesso negado"
          description={
            <>
              Seu endereço IP não está autorizado.
              {ipInfo?.message ? ` ${ipInfo.message}` : " Entre em contato com o administrador para solicitar acesso."}
            </>
          }
          detail={
            <span>
              Seu IP: <span className="font-medium">{ipInfo?.ip || "Desconhecido"}</span> · não autorizado
            </span>
          }
          onRetry={checkIpAccess}
          homeTo="/"
          homeLabel="Ir para o Dashboard"
          className="min-h-0 max-w-md"
        />
      </div>
    );
  }

  // Access allowed - render children
  return <>{children}</>;
}
