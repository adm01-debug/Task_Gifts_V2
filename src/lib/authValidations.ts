import { z } from "zod";

// Password strength validation
export const passwordSchema = z
  .string()
  .min(8, "Senha deve ter pelo menos 8 caracteres")
  .regex(/[A-Z]/, "Senha deve conter pelo menos uma letra maiúscula")
  .regex(/[a-z]/, "Senha deve conter pelo menos uma letra minúscula")
  .regex(/[0-9]/, "Senha deve conter pelo menos um número")
  .regex(/[^A-Za-z0-9]/, "Senha deve conter pelo menos um caractere especial");

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email é obrigatório")
  .email("Email inválido")
  .max(255, "Email muito longo");

// Letras Unicode (acentos, cedilha, ç), marca combinante (ç "decomposto"),
// espaço, hífen, apóstrofo e ponto — cobre D'Ávila, Ana-Maria e Jr.
const NOME_PERMITIDO = /^[\p{L}\p{M}][\p{L}\p{M}\s'.-]*$/u;

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Nome deve ter pelo menos 2 caracteres")
  .max(50, "Nome deve ter no máximo 50 caracteres")
  .refine((valor) => NOME_PERMITIDO.test(valor), { message: "Nome deve conter apenas letras" })
  .optional();

// Primeiro degrau de bloqueio de `check_login_lockout` (funcao vigente em
// producao): >= 5 falhas em 30 min ja bloqueia 5 min; >= 7 bloqueia 15; >= 10
// bloqueia 30. Antes aqui havia 10, entao com 5 falhas a tela prometia 5
// tentativas restantes enquanto o banco ja tinha bloqueado a conta.
// O estado real (is_locked, remaining_seconds, lockout_minutes) vem sempre da RPC.
export const MAX_TENTATIVAS_LOGIN = 5;

/** Tentativas restantes antes do bloqueio, ou null se o banco não informar. */
export function tentativasRestantes(lockout: { failed_attempts?: number } | null): number | null {
  const usadas = lockout?.failed_attempts;
  if (typeof usadas !== "number") return null;
  const restantes = MAX_TENTATIVAS_LOGIN - usadas;
  return restantes > 0 ? restantes : 0;
}

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
});

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
});

export type LoginFormData = z.infer<typeof loginSchema>;
export type SignupFormData = z.infer<typeof signupSchema>;

// Password strength checker
export function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
  checks: {
    minLength: boolean;
    hasUppercase: boolean;
    hasLowercase: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
    hasMinLength12: boolean;
  };
} {
  const checks = {
    minLength: password.length >= 8,
    hasUppercase: /[A-Z]/.test(password),
    hasLowercase: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecial: /[^A-Za-z0-9]/.test(password),
    hasMinLength12: password.length >= 12,
  };
  
  let score = 0;
  if (checks.minLength) score++;
  if (checks.hasMinLength12) score++;
  if (checks.hasUppercase) score++;
  if (checks.hasLowercase) score++;
  if (checks.hasNumber) score++;
  if (checks.hasSpecial) score++;
  
  if (score <= 2) return { score, label: "Fraca", color: "bg-destructive", checks };
  if (score <= 4) return { score, label: "Média", color: "bg-warning/10", checks };
  return { score, label: "Forte", color: "bg-success/10", checks };
}

const leakedCache = new Map<string, { isLeaked: boolean; occurrences: number }>();
// Cap the cache to bound memory and clear stale entries as the tab lives longer.
// Only successful lookups are cached, so a cleared password field or navigation
// away does not leave a failed/guessed password stored indefinitely.
const LEAKED_CACHE_MAX = 64;
function cacheResult(password: string, result: { isLeaked: boolean; occurrences: number }) {
  if (leakedCache.has(password)) {
    leakedCache.delete(password);
  }
  leakedCache.set(password, result);
  while (leakedCache.size > LEAKED_CACHE_MAX) {
    const oldest = leakedCache.keys().next().value;
    if (oldest === undefined) break;
    leakedCache.delete(oldest);
  }
}

// Check if password has been leaked using Have I Been Pwned API (k-anonymity)
export async function checkPasswordLeaked(password: string): Promise<{
  isLeaked: boolean;
  occurrences: number;
}> {
  try {
    const cached = leakedCache.get(password);
    if (cached) return cached;

    // Create SHA-1 hash of the password
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-1', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    
    // Use k-anonymity: only send first 5 characters of hash
    const prefix = hashHex.substring(0, 5);
    const suffix = hashHex.substring(5);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);
    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: {
        'Add-Padding': 'true', // Extra security
      },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      // HIBP API error - silently fail (do not cache; may be a transient outage)
      return { isLeaked: false, occurrences: 0 };
    }
    
    const text = await response.text();
    const lines = text.split('\n');
    
    for (const line of lines) {
      const [hashSuffix, count] = line.split(':');
      if (hashSuffix.trim() === suffix) {
        const result = { isLeaked: true, occurrences: parseInt(count.trim(), 10) };
        cacheResult(password, result);
        return result;
      }
    }
    
    const notLeaked = { isLeaked: false, occurrences: 0 };
    cacheResult(password, notLeaked);
    return notLeaked;
  } catch (err: unknown) {
    // Silently fail - leaked password check should not block auth (do not cache)
    return { isLeaked: false, occurrences: 0 };
  }
}
