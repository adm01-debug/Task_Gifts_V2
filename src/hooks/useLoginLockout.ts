import { useState, useEffect, useCallback } from "react";

interface LockoutStatus {
  is_locked: boolean;
  failed_attempts: number;
  remaining_seconds: number;
  lockout_until: string | null;
  lockout_minutes?: number;
}

// S16: o contador de falhas mora SO neste navegador. Antes ele ia para o banco
// por RPC de anon (log_login_attempt/check_login_lockout), e qualquer pessoa
// travava a tela de login de outra registrando falhas no e-mail dela. Faixas
// iguais as de check_login_lockout: janela de 30 min; 5 falhas -> 5 min,
// 7 -> 15 min, 10 -> 30 min, contados da ultima falha.
const CHAVE_FALHAS = "tg:login-falhas";
const JANELA_MS = 30 * 60 * 1000;

function lerMapa(): Record<string, number[]> {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE_FALHAS) || "{}");
    return bruto && typeof bruto === "object" && !Array.isArray(bruto) ? bruto : {};
  } catch {
    return {};
  }
}

function falhasRecentes(email: string): number[] {
  const lista = lerMapa()[email];
  const agora = Date.now();
  return Array.isArray(lista) ? lista.filter((t) => typeof t === "number" && agora - t < JANELA_MS) : [];
}

function gravarFalhas(email: string, lista: number[]) {
  try {
    const mapa = lerMapa();
    const agora = Date.now();
    // Aproveita para descartar e-mails sem falha na janela.
    for (const k of Object.keys(mapa)) {
      if (!Array.isArray(mapa[k]) || !mapa[k].some((t) => agora - t < JANELA_MS)) delete mapa[k];
    }
    if (lista.length) mapa[email] = lista; else delete mapa[email];
    localStorage.setItem(CHAVE_FALHAS, JSON.stringify(mapa));
  } catch {
    // localStorage indisponivel (modo privado/cota): sem aviso local, login segue.
  }
}

function calcularStatus(lista: number[]): LockoutStatus {
  const n = lista.length;
  const minutos = n >= 10 ? 30 : n >= 7 ? 15 : n >= 5 ? 5 : 0;
  if (!minutos) {
    return { is_locked: false, failed_attempts: n, remaining_seconds: 0, lockout_until: null, lockout_minutes: 0 };
  }
  const ate = Math.max(...lista) + minutos * 60 * 1000;
  const restante = Math.max(0, Math.ceil((ate - Date.now()) / 1000));
  return {
    is_locked: restante > 0,
    failed_attempts: n,
    remaining_seconds: restante,
    lockout_until: new Date(ate).toISOString(),
    lockout_minutes: minutos,
  };
}

export function useLoginLockout(email: string) {
  // O bloqueio NAO e controle de seguranca (qualquer um pula com curl no
  // /auth/v1/token): quem barra senha errada e o Supabase Auth. Este hook so
  // entrega a experiencia de avisar quem esta errando NESTE navegador.
  const [lockoutStatus, setLockoutStatus] = useState<LockoutStatus | null>(null);
  // Mantido na interface (AuthFormContent.lockoutIndisponivel); sem RPC, nunca fica indisponivel.
  const statusIndisponivel = false;
  const [remainingTime, setRemainingTime] = useState(0);
  const [isChecking, setIsChecking] = useState(false);

  const checkLockout = useCallback(async () => {
    if (!email || email.length < 3) {
      setLockoutStatus(null);
      setRemainingTime(0);
      return null;
    }
    setIsChecking(true);
    const status = calcularStatus(falhasRecentes(email.toLowerCase().trim()));
    setLockoutStatus(status);
    setRemainingTime(status.remaining_seconds);
    setIsChecking(false);
    return status;
  }, [email]);

  // Mesmo criterio do banco: qualquer erro do signInWithPassword conta.
  const logFailedAttempt = useCallback(async (_errorMessage: string) => {
    if (!email) return null;
    const chave = email.toLowerCase().trim();
    const lista = [...falhasRecentes(chave), Date.now()];
    gravarFalhas(chave, lista);
    const status = calcularStatus(lista);
    setLockoutStatus(status);
    setRemainingTime(status.remaining_seconds);
    return status;
  }, [email]);

  const resetAttempts = useCallback(async () => {
    if (!email) return;
    gravarFalhas(email.toLowerCase().trim(), []);
    setLockoutStatus(null);
    setRemainingTime(0);
  }, [email]);

  // Countdown timer
  useEffect(() => {
    if (remainingTime <= 0) return;

    const timer = setInterval(() => {
      setRemainingTime((prev) => {
        if (prev <= 1) {
          setLockoutStatus((status) =>
            status ? { ...status, is_locked: false, remaining_seconds: 0 } : null
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [remainingTime]);

  // Format remaining time for display
  const formatRemainingTime = useCallback(() => {
    if (remainingTime <= 0) return "";
    
    const minutes = Math.floor(remainingTime / 60);
    const seconds = remainingTime % 60;
    
    if (minutes > 0) {
      return `${minutes}:${seconds.toString().padStart(2, "0")}`;
    }
    return `${seconds}s`;
  }, [remainingTime]);

  return {
    lockoutStatus,
    remainingTime,
    isLocked: lockoutStatus?.is_locked ?? false,
    failedAttempts: lockoutStatus?.failed_attempts ?? 0,
    isChecking,
    /** Sempre false: o status e calculado no navegador (S16), nao ha RPC que possa falhar. */
    statusIndisponivel,
    checkLockout,
    logFailedAttempt,
    resetAttempts,
    formatRemainingTime,
  };
}
